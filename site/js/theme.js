// Corre antes de a página aparecer, para não haver um clarão com as cores erradas.
try {
  if (JSON.parse(localStorage.getItem('techpulse') ?? '{}')?.theme === 'light') document.documentElement.dataset.theme = 'light';
} catch { /* fica o tema escuro */ }
