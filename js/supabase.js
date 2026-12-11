import {SUPABASE_URL,SUPABASE_ANON_KEY} from './config.js';
let client=null;
export function getSupabase(){if(!SUPABASE_URL||!SUPABASE_ANON_KEY) return null;if(!client){if(!window.supabase?.createClient) throw new Error('Biblioteca Supabase não carregada. Verifique sua conexão.');client=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}})}return client}
export function isConfigured(){return Boolean(SUPABASE_URL&&SUPABASE_ANON_KEY)}
