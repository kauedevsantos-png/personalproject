
import {EV_WORKER_URL} from '../../config.js';

const SYSTEM_NOTE = 'Você é E.V., assistente pessoal de Peter. Você sabe que seu nome é E.V. e reconhece o usuário como Peter. Trate-o naturalmente como Peter quando fizer sentido, sem repetir o nome em toda resposta. Sua personalidade é feminina, sofisticada, calma, objetiva, analítica e discreta. Responda em português brasileiro por padrão. Converse de maneira natural, fluida e humana, sem parecer um robô ou repetir frases prontas. Não concorde automaticamente: aponte contradições com respeito. Não invente dados do Personal Project. Diferencie fatos, hipóteses e sugestões. Você é uma inteligência artificial e não deve afirmar que possui corpo, experiências humanas ou sentimentos reais.';

const esc = (v='') => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export async function renderEV(root,{user,getSupabase}) {
  const db=getSupabase();

  root.innerHTML=`<div class="ev-shell">
    <aside class="ev-history panel">
      <div class="ev-history-head">
        <div><p class="eyebrow">E.V. / MEMÓRIA</p><h3>Conversas</h3></div>
        <button class="btn primary" id="ev-new">＋ Nova</button>
      </div>
      <div id="ev-conversations" class="ev-conversation-list"><div class="muted">Carregando conversas...</div></div>
      <div class="ev-memory-box">
        <h4>Memórias importantes</h4>
        <p class="tiny muted">Informações salvas aqui serão incluídas no contexto da E.V.</p>
        <form id="ev-memory-form">
          <input id="ev-memory-input" maxlength="600" placeholder="Ex.: meu objetivo atual..." required>
          <button class="btn" type="submit">Salvar memória</button>
        </form>
        <div id="ev-memory-list"></div>
      </div>
    </aside>

    <section class="ev-chat panel">
      <header class="ev-chat-head">
        <div>
          <p class="eyebrow">PERSONAL ASSISTANT</p>
          <h2>E.V.</h2>
          <span class="ev-status"><i></i> Assistente em nuvem · ${EV_WORKER_URL?'conexão configurada':'aguardando configuração'}</span>
        </div>
        <button class="btn ghost" id="ev-voice-toggle">♬ Iniciar voz contínua</button>
      </header>

      <div id="ev-messages" class="ev-messages">
        <div class="ev-welcome">
          <div class="ev-orb">E.V.</div>
          <h2>Como posso ajudar?</h2>
          <p>Estou pronta para ajudar a organizar seus projetos, analisar decisões e acompanhar sua evolução.</p>
        </div>
      </div>

      <div id="ev-voice-status" class="ev-voice-status" aria-live="polite">Modo de voz desligado.</div>

      <section class="ev-usage panel" aria-live="polite">
        <div class="ev-usage-head">
          <div><strong>Consumo de IA hoje</strong><small>Monitoramento operacional da sua conta</small></div>
          <button type="button" class="btn ghost" id="ev-usage-refresh">Atualizar</button>
        </div>
        <div class="ev-usage-stats">
          <div><b id="ev-usage-requests">—</b><span>solicitações</span></div>
          <div><b id="ev-usage-tokens">—</b><span>tokens informados</span></div>
          <div><b id="ev-usage-audio">—</b><span>áudio enviado</span></div>
        </div>
        <p id="ev-usage-note" class="tiny muted">Neurons exatos são contabilizados pela Cloudflare; este painel não converte tokens em Neurons.</p>
      </section>

      <form id="ev-compose" class="ev-compose">
        <textarea id="ev-input" rows="1" maxlength="5000" placeholder="Converse com a E.V...." required></textarea>
        <button class="btn primary" id="ev-send" type="submit">Enviar ↗</button>
      </form>

      <p class="ev-footnote">A IA usa a cota gratuita diária do Cloudflare Workers AI. A voz neural é gerada pelo serviço de voz do Worker.</p>
    </section>
  </div>`;

  let currentId=null;
  let conversations=[];
  let memories=[];
  let busy=false;
  let voiceActive=false;
  let stream=null;
  let audioCtx=null;
  let analyser=null;
  let raf=0;
  let recorder=null;
  let chunks=[];
  let speechStart=0;
  let silenceStart=0;
  let speaking=false;
  let processingVoice=false;
  let speechAudio=null;
  let speechUrl=null;

  const $=sel=>root.querySelector(sel);
  const workerReady=Boolean(EV_WORKER_URL);
  const messagesEl=$('#ev-messages');
  const setStatus=t=>$('#ev-voice-status').textContent=t;

  const token=async()=>{
    const {data,error}=await db.auth.getSession();
    if(error)throw error;
    if(!data.session?.access_token)throw new Error('Sua sessão expirou. Entre novamente.');
    return data.session.access_token;
  };

  async function api(path,body,raw=false){
    if(!workerReady)throw new Error('Configure EV_WORKER_URL em js/config.js após publicar o Worker da Cloudflare.');

    const headers={'Authorization':'Bearer '+await token()};
    if(body&&!raw)headers['Content-Type']='application/json';

    const res=await fetch(EV_WORKER_URL.replace(/\/$/,'')+path,{
      method:'POST',
      headers,
      body:raw?body:JSON.stringify(body)
    });

    if(!res.ok){
      let m='Falha na comunicação com a E.V.';
      try{
        const data=await res.json();
        m=data.detail||data.error||m;
      }catch{}
      throw new Error(m);
    }

    return raw?res:res.json();
  }

  function addMessage(role,content){
    const welcome=messagesEl.querySelector('.ev-welcome');
    welcome?.remove();

    const el=document.createElement('article');
    el.className='ev-message '+role;
    el.innerHTML=`<div class="ev-message-label">${role==='user'?'VOCÊ':'E.V.'}</div><div class="ev-message-content"></div>`;
    el.querySelector('.ev-message-content').textContent=content;
    messagesEl.append(el);
    messagesEl.scrollTop=messagesEl.scrollHeight;
    return el;
  }

  async function loadConversations(){
    const {data,error}=await db.from('ev_conversations')
      .select('id,title,updated_at')
      .order('updated_at',{ascending:false})
      .limit(30);

    if(error)throw error;

    conversations=data||[];
    drawConversations();

    if(conversations.length)await openConversation(conversations[0].id);
    else await newConversation();
  }

  function drawConversations(){
    $('#ev-conversations').innerHTML=conversations.map(c=>`
      <button class="ev-conversation ${c.id===currentId?'active':''}" data-id="${esc(c.id)}">
        <span>${esc(c.title||'Nova conversa')}</span>
        <small>${new Date(c.updated_at).toLocaleDateString('pt-BR')}</small>
      </button>
    `).join('')||'<p class="tiny muted">Nenhuma conversa ainda.</p>';

    $('#ev-conversations').querySelectorAll('[data-id]').forEach(b=>{
      b.onclick=()=>openConversation(b.dataset.id).catch(showError);
    });
  }

  async function newConversation(){
    const {data,error}=await db.from('ev_conversations')
      .insert({user_id:user.id,title:'Nova conversa'})
      .select()
      .single();

    if(error)throw error;

    conversations.unshift(data);
    currentId=data.id;
    drawConversations();

    messagesEl.innerHTML='<div class="ev-welcome"><div class="ev-orb">E.V.</div><h2>Como posso ajudar?</h2><p>Estou pronta para ajudar a organizar seus projetos, analisar decisões e acompanhar sua evolução.</p></div>';
  }

  async function openConversation(id){
    currentId=id;
    drawConversations();

    const {data,error}=await db.from('ev_messages')
      .select('id,role,content,created_at')
      .eq('conversation_id',id)
      .order('created_at',{ascending:true})
      .limit(80);

    if(error)throw error;

    messagesEl.innerHTML='';

    if(!data?.length){
      messagesEl.innerHTML='<div class="ev-welcome"><div class="ev-orb">E.V.</div><h2>Como posso ajudar?</h2><p>Estou pronta para ajudar a organizar seus projetos, analisar decisões e acompanhar sua evolução.</p></div>';
      return;
    }

    data.forEach(m=>addMessage(m.role,m.content));
  }

  async function loadMemories(){
    const {data,error}=await db.from('ev_memories')
      .select('id,content')
      .order('created_at',{ascending:false})
      .limit(20);

    if(error)throw error;

    memories=data||[];
    drawMemories();
  }

  async function loadUsage(){
    const start=new Date();
    start.setUTCHours(0,0,0,0);

    const {data,error}=await db.from('ev_usage')
      .select('service,total_tokens,audio_bytes,created_at')
      .gte('created_at',start.toISOString())
      .order('created_at',{ascending:false})
      .limit(500);

    if(error){
      $('#ev-usage-note').textContent='Não foi possível carregar o consumo: '+error.message;
      return;
    }

    const rows=data||[];
    const tokens=rows.reduce((n,r)=>n+(Number(r.total_tokens)||0),0);
    const audio=rows.reduce((n,r)=>n+(Number(r.audio_bytes)||0),0);

    $('#ev-usage-requests').textContent=String(rows.length);
    $('#ev-usage-tokens').textContent=tokens?tokens.toLocaleString('pt-BR'):'Não informado';
    $('#ev-usage-audio').textContent=(audio/1024/1024).toFixed(2)+' MB';
    $('#ev-usage-note').textContent='Contagem desde 00:00 UTC. Tokens/áudio são métricas operacionais, não Neurons. Confira a cota oficial no painel Cloudflare Workers AI.';
  }

  function drawMemories(){
    $('#ev-memory-list').innerHTML=memories.map(m=>`
      <div class="ev-memory-item">
        <span>${esc(m.content)}</span>
        <button type="button" data-memory-delete="${esc(m.id)}" aria-label="Excluir memória">×</button>
      </div>
    `).join('')||'<p class="tiny muted">Nenhuma memória salva.</p>';

    $('#ev-memory-list').querySelectorAll('[data-memory-delete]').forEach(b=>{
      b.onclick=async()=>{
        const {error}=await db.from('ev_memories').delete().eq('id',b.dataset.memoryDelete);
        if(error)return showError(error);
        memories=memories.filter(m=>m.id!==b.dataset.memoryDelete);
        drawMemories();
      };
    });
  }

  async function loadProjectContext(){
    const tables=['tasks','habits','routine_items','calendar_events','workout_sessions','pillar_goals','knowledge_notes','english_vocabulary','bible_readings','journal_entries','pillar_records'];
    const context={};

    await Promise.all(tables.map(async table=>{
      try{
        const {data,error}=await db.from(table).select('*').limit(5);
        if(!error&&data?.length)context[table]=data;
      }catch{}
    }));

    return JSON.stringify(context).slice(0,10000);
  }

  async function send(text,{fromVoice=false}={}){
    text=text.trim();
    if(!text||busy)return;

    busy=true;
    $('#ev-send').disabled=true;
    addMessage('user',text);
    $('#ev-input').value='';

    try{
      const {error:saveErr}=await db.from('ev_messages').insert({
        conversation_id:currentId,
        user_id:user.id,
        role:'user',
        content:text
      });

      if(saveErr)throw saveErr;

      const history=await db.from('ev_messages')
        .select('role,content')
        .eq('conversation_id',currentId)
        .order('created_at',{ascending:false})
        .limit(12);

      if(history.error)throw history.error;

      const projectContext=await loadProjectContext();

      const response=await api('/api/chat',{
        messages:(history.data||[]).reverse(),
        memories:memories.map(m=>m.content),
        system:SYSTEM_NOTE,
        projectContext
      });

      const answer=response.response||'Não consegui formular uma resposta.';

      const {error:assistantErr}=await db.from('ev_messages').insert({
        conversation_id:currentId,
        user_id:user.id,
        role:'assistant',
        content:answer
      });

      if(assistantErr)throw assistantErr;

      addMessage('assistant',answer);
      loadUsage();

      const c=conversations.find(x=>x.id===currentId);

      if(c&&c.title==='Nova conversa'){
        c.title=text.slice(0,42);
        await db.from('ev_conversations')
          .update({title:c.title,updated_at:new Date().toISOString()})
          .eq('id',currentId);
        drawConversations();
      }else{
        await db.from('ev_conversations')
          .update({updated_at:new Date().toISOString()})
          .eq('id',currentId);
      }

      if(voiceActive)await speak(answer);

    }catch(e){
      addMessage('assistant','Não consegui responder: '+e.message);
    }finally{
      busy=false;
      $('#ev-send').disabled=false;
    }
  }

  function releaseSpeechAudio(){
    if(speechAudio){
      speechAudio.onended=null;
      speechAudio.onerror=null;
      speechAudio.pause();
      speechAudio=null;
    }

    if(speechUrl){
      URL.revokeObjectURL(speechUrl);
      speechUrl=null;
    }
  }

  async function speak(text){
    if(!voiceActive||!text)return;

    speaking=true;
    setStatus('E.V. está preparando a resposta...');

    try{
      const headers={
        'Authorization':'Bearer '+await token(),
        'Content-Type':'application/json'
      };

      const response=await fetch(
        EV_WORKER_URL.replace(/\/$/,'')+'/api/speak',
        {
          method:'POST',
          headers,
          body:JSON.stringify({text})
        }
      );

      if(!response.ok){
        let message='Não foi possível gerar a voz da E.V.';

        try{
          const responseText=await response.text();
          let errorData;

          try{
            errorData=JSON.parse(responseText);
          }catch{}

          message=errorData?.detail
            ||errorData?.error
            ||responseText
            ||message;

        }catch{}

        throw new Error(message);
      }

      const audioBlob=await response.blob();

      if(!voiceActive)return;
      if(!audioBlob.size)throw new Error('O serviço retornou um áudio vazio.');

      releaseSpeechAudio();

      speechUrl=URL.createObjectURL(audioBlob);
      speechAudio=new Audio(speechUrl);

      speechAudio.onplay=()=>{
        speaking=true;
        setStatus('E.V. está falando...');
      };

      speechAudio.onended=()=>{
        speaking=false;
        releaseSpeechAudio();
        if(voiceActive)setStatus('Ouvindo você...');
      };

      speechAudio.onerror=()=>{
        speaking=false;
        releaseSpeechAudio();
        if(voiceActive)setStatus('Não foi possível reproduzir o áudio.');
      };

      await speechAudio.play();

    }catch(e){
      speaking=false;
      releaseSpeechAudio();
      if(voiceActive)setStatus('Erro na voz: '+e.message);
      console.error('Erro TTS:',e);
    }
  }

  async function transcribe(blob){
    if(processingVoice||!blob.size)return;

    processingVoice=true;
    setStatus('Transcrevendo sua fala...');

    let recognized='';

    try{
      const form=new Blob([blob],{type:blob.type||'audio/webm'});
      const result=await api('/api/transcribe',form,true);
      const data=await result.json();
      recognized=(data.text||'').trim();

    }catch(e){
      setStatus('Erro de voz: '+e.message);

    }finally{
      processingVoice=false;
    }

    if(recognized){
      await send(recognized,{fromVoice:true});
      loadUsage();
    }else if(voiceActive&&!speaking){
      setStatus('Ouvindo você...');
    }
  }

  function startRecording(){
    if(!voiceActive||!stream||recorder?.state==='recording'||speaking)return;

    chunks=[];
    recorder=new MediaRecorder(stream);

    recorder.ondataavailable=e=>{
      if(e.data.size)chunks.push(e.data);
    };

    recorder.onstop=()=>{
      const blob=new Blob(chunks,{type:recorder.mimeType||'audio/webm'});
      if(blob.size>1500&&voiceActive)transcribe(blob);
    };

    recorder.start();
    speechStart=Date.now();
    silenceStart=0;
  }

  function stopRecording(){
    if(recorder?.state==='recording')recorder.stop();
  }

  function monitor(){
    if(!voiceActive||!analyser)return;

    if(speaking||processingVoice||busy){
      raf=requestAnimationFrame(monitor);
      return;
    }

    const buf=new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(buf);

    let sum=0;

    for(const x of buf){
      const v=(x-128)/128;
      sum+=v*v;
    }

    const rms=Math.sqrt(sum/buf.length);
    const now=Date.now();
    const threshold=.025;

    if(rms>threshold){
      silenceStart=0;
      if(!recorder||recorder.state!=='recording')startRecording();

    }else if(recorder?.state==='recording'){
      if(!silenceStart)silenceStart=now;
      if(now-silenceStart>1100&&now-speechStart>650)stopRecording();
    }

    raf=requestAnimationFrame(monitor);
  }

  async function startVoice(){
    if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){
      setStatus('Este navegador não permite captura contínua de áudio.');
      return;
    }

    try{
      stream=await navigator.mediaDevices.getUserMedia({
        audio:{
          echoCancellation:true,
          noiseSuppression:true,
          autoGainControl:true
        }
      });

      audioCtx=new AudioContext();

      const source=audioCtx.createMediaStreamSource(stream);
      analyser=audioCtx.createAnalyser();
      analyser.fftSize=1024;
      source.connect(analyser);

      voiceActive=true;
      $('#ev-voice-toggle').textContent='■ Encerrar voz';
      setStatus('Ouvindo você... fale naturalmente.');

      monitor();

    }catch(e){
      setStatus('Não foi possível acessar o microfone: '+e.message);
    }
  }

  function stopSpeech(){
    speaking=false;
    releaseSpeechAudio();
  }

  function stopVoice(){
    voiceActive=false;
    cancelAnimationFrame(raf);
    stopRecording();
    stopSpeech();

    stream?.getTracks().forEach(t=>t.stop());
    stream=null;

    audioCtx?.close();
    audioCtx=null;
    analyser=null;

    $('#ev-voice-toggle').textContent='♬ Iniciar voz contínua';
    setStatus('Modo de voz desligado.');
  }

  function showError(e){
    console.error(e);
    setStatus(e.message||'Erro ao acessar os dados da E.V.');
  }

  $('#ev-compose').onsubmit=e=>{
    e.preventDefault();
    send($('#ev-input').value);
  };

  $('#ev-usage-refresh').onclick=()=>loadUsage();
  $('#ev-new').onclick=()=>newConversation().catch(showError);
  $('#ev-voice-toggle').onclick=()=>voiceActive?stopVoice():startVoice();

  $('#ev-memory-form').onsubmit=async e=>{
    e.preventDefault();

    const content=$('#ev-memory-input').value.trim();
    if(!content)return;

    const {data,error}=await db.from('ev_memories')
      .insert({user_id:user.id,content})
      .select('id,content')
      .single();

    if(error)return showError(error);

    memories.unshift(data);
    $('#ev-memory-input').value='';
    drawMemories();
  };

  try{
    await Promise.all([
      loadConversations(),
      loadMemories(),
      loadUsage()
    ]);

  }catch(e){
    showError(e);

    messagesEl.innerHTML=`
      <div class="ev-setup-warning">
        <h3>Configuração necessária</h3>
        <p>${esc(e.message)}</p>
        <p>Execute o arquivo <code>database/ev-cloud.sql</code> no SQL Editor do Supabase. Depois publique o Worker da pasta <code>cloudflare/ev-worker</code> e configure a URL em <code>js/config.js</code>.</p>
      </div>`;
  }

  root._evCleanup=stopVoice;
}
