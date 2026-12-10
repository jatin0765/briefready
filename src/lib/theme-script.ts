export const PREFS_KEY = "briefready:prefs";

/** Runs before paint so the page never flashes the wrong theme. */
export const THEME_SCRIPT = `(function(){try{var p=JSON.parse(localStorage.getItem('${PREFS_KEY}')||'{}');var t=p.theme||'light';if(t==='system'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t;if(p.lang==='hi')document.documentElement.lang='hi'}catch(e){document.documentElement.dataset.theme='light'}})();`;
