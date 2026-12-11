import {getSupabase} from './supabase.js';
export async function list(table,filters={}){const db=getSupabase();if(!db)throw new Error('Configure o Supabase em js/config.js para salvar seus dados.');let q=db.from(table).select('*').order('created_at',{ascending:false});for(const [k,v] of Object.entries(filters))q=q.eq(k,v);const {data,error}=await q; if(error)throw error;return data||[]}
export async function insert(table,payload){const db=getSupabase();if(!db)throw new Error('Configure o Supabase em js/config.js.');const {data,error}=await db.from(table).insert(payload).select().single();if(error)throw error;return data}
export async function update(table,id,payload){const db=getSupabase();const {data,error}=await db.from(table).update(payload).eq('id',id).select().single();if(error)throw error;return data}
export async function remove(table,id){const db=getSupabase();const {error}=await db.from(table).delete().eq('id',id);if(error)throw error}
export async function currentUser(){const db=getSupabase();if(!db)return null;const {data:{user},error}=await db.auth.getUser();if(error)throw error;return user}
