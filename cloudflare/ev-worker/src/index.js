const JSON_HEADERS = {"content-type":"application/json; charset=utf-8"};
function cors(request, env){const origin=request.headers.get('Origin')||'';const allowed=env.APP_ORIGIN||'';return origin===allowed?{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Authorization, Content-Type","Vary":"Origin"}:{};}
function json(data,status=200,headers={}){return new Response(JSON.stringify(data),{status,headers:{...JSON_HEADERS,...headers}})}
async function authenticate(request,env){const auth=request.headers.get('Authorization')||'';if(!auth.startsWith('Bearer '))return null;const r=await fetch(`${env.SUPABASE_URL}/auth/v1/user`,{headers:{apikey:env.SUPABASE_ANON_KEY,Authorization:auth}});if(!r.ok)return null;const u=await r.json();return u?.id?u:null;}
async function logUsage(env,auth,userId,entry){try{await fetch(`${env.SUPABASE_URL}/rest/v1/ev_usage`,{method:'POST',headers:{apikey:env.SUPABASE_ANON_KEY,Authorization:auth,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({user_id:userId,...entry})})}catch{}}
function isQuotaError(error){const m=String(error?.message||error||'').toLowerCase();return m.includes('daily free allocation')||m.includes('neurons')||m.includes('quota exceeded')||m.includes('quota has been exceeded')}
export default {async fetch(request,env){const headers=cors(request,env);if(request.method==='OPTIONS')return new Response(null,{status:204,headers});if(!headers['Access-Control-Allow-Origin'])return json({error:'Origem não autorizada.'},403);
 const url=new URL(request.url);if(request.method!=='POST')return json({error:'Método não permitido.'},405,headers);
 const auth=request.headers.get('Authorization')||'';const user=await authenticate(request,env);if(!user)return json({error:'Sessão inválida. Entre novamente no Personal Project.'},401,headers);
 try{
  if(url.pathname==='/api/chat'){
   const body=await request.json();const messages=Array.isArray(body.messages)?body.messages.slice(-12):[];const memories=Array.isArray(body.memories)?body.memories.slice(0,20):[];
   if(!messages.length)return json({error:'Envie uma mensagem para começar.'},400,headers);
   const clean=messages.map(m=>({role:m.role==='assistant'?'assistant':'user',content:String(m.content||'').slice(0,3500)}));
   const projectContext=String(body.projectContext||'').slice(0,10000);
   const system=`Você é E.V., assistente pessoal feminina, sofisticada, calma, objetiva, analítica e discreta. Fale em português brasileiro, salvo pedido diferente. Questione decisões ruins com respeito. Nunca invente dados pessoais ou do sistema. Se não houver dados de um módulo, diga que não tem acesso a eles.\n\nDADOS RECENTES DOS MÓDULOS DO PERSONAL PROJECT (podem estar incompletos):\n${projectContext||'Nenhum dado de módulo disponível.'}\n\nMEMÓRIAS SALVAS PELO USUÁRIO:\n${memories.map(x=>'- '+String(x).slice(0,600)).join('\n')||'Nenhuma memória cadastrada.'}\n\n${String(body.system||'').slice(0,1200)}`;
   const result=await env.AI.run('@cf/ibm-granite/granite-4.0-h-micro',{messages:[{role:'system',content:system},...clean],max_tokens:260,temperature:0.55});
   const response=result?.response||result?.output||'';if(!response)return json({error:'O modelo não retornou uma resposta. Tente novamente mais tarde.'},502,headers);
   const usage=result?.usage||{};await logUsage(env,auth,user.id,{service:'chat',model:'@cf/ibm-granite/granite-4.0-h-micro',prompt_tokens:Number(usage.prompt_tokens)||null,completion_tokens:Number(usage.completion_tokens)||null,total_tokens:Number(usage.total_tokens)||null});
   return json({response:String(response),model:'@cf/ibm-granite/granite-4.0-h-micro',usage:{prompt_tokens:usage.prompt_tokens??null,completion_tokens:usage.completion_tokens??null,total_tokens:usage.total_tokens??null}},200,headers);
  }
  if(url.pathname==='/api/transcribe'){
   const type=request.headers.get('Content-Type')||'';if(!type.startsWith('audio/'))return json({error:'Envie um arquivo de áudio.'},415,headers);
   const bytes=new Uint8Array(await request.arrayBuffer());if(bytes.byteLength<1500)return json({text:''},200,headers);if(bytes.byteLength>8*1024*1024)return json({error:'Áudio muito longo. Fale em frases menores.'},413,headers);
   const result=await env.AI.run('@cf/openai/whisper-large-v3-turbo',{audio:[...bytes],task:'transcribe',language:'portuguese',vad_filter:true});
   const usage=result?.usage||{};await logUsage(env,auth,user.id,{service:'transcription',model:'@cf/openai/whisper-large-v3-turbo',audio_bytes:bytes.byteLength,prompt_tokens:Number(usage.prompt_tokens)||null,completion_tokens:Number(usage.completion_tokens)||null,total_tokens:Number(usage.total_tokens)||null});
   return json({text:String(result?.text||'').trim(),usage:{prompt_tokens:usage.prompt_tokens??null,completion_tokens:usage.completion_tokens??null,total_tokens:usage.total_tokens??null}},200,headers);
  }
  return json({error:'Rota não encontrada.'},404,headers);
 }catch(e){if(isQuotaError(e))return json({error:'A cota gratuita diária de IA da Cloudflare foi atingida. A E.V. voltará a responder quando a cota for renovada.',code:'DAILY_QUOTA_REACHED'},429,headers);return json({error:'Falha no serviço de IA. O modelo pode estar temporariamente indisponível.',detail:String(e?.message||'').slice(0,180)},503,headers)}
}};
