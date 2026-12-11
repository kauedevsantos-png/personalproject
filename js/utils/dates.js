export const todayISO=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
export const dateBR=(v)=>v?new Date(`${String(v).slice(0,10)}T12:00:00`).toLocaleDateString('pt-BR'):'—';
export const dateTimeBR=(v)=>v?new Date(v).toLocaleString('pt-BR'):'—';
export const addDays=(v,n)=>{const d=new Date(`${v}T12:00:00`);d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)};
