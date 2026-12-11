import {getSupabase,isConfigured} from './supabase.js';
export async function signIn(email,password){const db=getSupabase();if(!db)throw new Error('Antes de entrar, configure SUPABASE_URL e SUPABASE_ANON_KEY em js/config.js.');const {data,error}=await db.auth.signInWithPassword({email,password});if(error)throw error;return data}
export async function signUp(email,password){const db=getSupabase();if(!db)throw new Error('Configure o Supabase em js/config.js.');const {data,error}=await db.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname}});if(error)throw error;return data}
export async function signOut(){const db=getSupabase();if(db){const {error}=await db.auth.signOut();if(error)throw error}}
export async function recover(email){const db=getSupabase();if(!db)throw new Error('Configure o Supabase em js/config.js.');const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname+'?reset=1'});if(error)throw error}
export async function getSession(){if(!isConfigured())return null;const db=getSupabase();const {data,error}=await db.auth.getSession();if(error)throw error;return data.session}
export async function updatePassword(password){const db=getSupabase();const {error}=await db.auth.updateUser({password});if(error)throw error}
