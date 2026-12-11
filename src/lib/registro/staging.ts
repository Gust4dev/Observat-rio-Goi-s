/** The site is intentionally public while its access model is being rebuilt. */
export function publicacaoTextoImediata(): boolean { return true; }
export function ambienteEscritaHabilitado(): boolean { return true; }
export function exigirStaging(request?: Request): void { void request; }
export function captchaRegistroObrigatorio(): boolean { return false; }
export function participacaoProtegidaVercel(): boolean { return true; }
