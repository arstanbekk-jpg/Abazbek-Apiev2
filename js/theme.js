// Loaded before CSS so the chosen palette is used on the first paint.
(() => {
    const key = 'apiev-theme';
    const localFile = location.protocol === 'file:';
    const meta = document.querySelector('meta[name="theme-color"]');
    function apply(theme) {
        document.documentElement.dataset.theme = theme;
        meta.content = theme === 'light' ? '#faf7f2' : '#141412';
        document.dispatchEvent(new Event('themechange'));
    }
    function restore() {
        let theme = localFile && new URLSearchParams(location.search).get('theme');
        try { theme ||= localStorage.getItem(key); } catch {}
        apply(theme === 'dark' ? 'dark' : 'light');
    }
    restore();
    window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
    window.addEventListener('storage', event => { if (event.key === key) restore(); });
    document.addEventListener('click', event => {
        if (!event.target.closest('.theme-toggle')) return;
        const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        apply(theme);
        try { localStorage.setItem(key, theme); } catch {}
        if (localFile && location.search.includes('theme=')) {
            const url = new URL(location.href);
            url.searchParams.set('theme', theme);
            try { history.replaceState(null, '', url); } catch {}
        }
    });
    // Browsers may isolate localStorage for each file in an unpacked site.
    if (localFile) {
        const passTheme = event => {
            const link = event.target.closest('a[href]');
            if (!link || link.protocol !== 'file:' || !link.pathname.endsWith('.html')) return;
            const url = new URL(link.href);
            url.searchParams.set('theme', document.documentElement.dataset.theme);
            link.href = url.href;
        };
        document.addEventListener('click', passTheme, true);
        document.addEventListener('auxclick', passTheme, true);
    }
})();
