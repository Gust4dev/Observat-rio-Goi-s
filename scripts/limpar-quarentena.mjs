// Execute on a trusted server. Dry run unless --apply. Never logs paths/secrets.
import { limparImagens } from '../src/lib/registro/limpeza-imagens.mjs';
try {
 if (process.argv.slice(2).some(arg => arg !== '--apply')) throw Error('Argumento inválido');
 const key = process.env.SUPABASE_SECRET_KEY?.trim();
 if (!key?.startsWith('sb_secret_')) throw Error('Configure a chave de limpeza no ambiente local.');
 console.log(JSON.stringify(await limparImagens({
   base: process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
   key,
   apply: process.argv.includes('--apply'),
 })));
} catch { console.error('Limpeza não concluída; repetir no próximo agendamento.'); process.exitCode = 1; }
