/* ============================================================
   PORTAL THEME ENGINE (Dark / Light with Sun & Moon Switch)
   Exclusively for Student Dashboard & Student Portal
   Admin side is locked to 100% default dark CSS
   ============================================================ */
(function() {
    // 1. If on admin page, enforce dark theme and exit
    if (document.body && document.body.classList.contains('admin-body')) {
        document.documentElement.setAttribute('data-theme', 'dark');
        document.documentElement.classList.remove('light-mode');
        return;
    }

    // 2. Immediate theme application for student portal to prevent FOIT
    const savedTheme = localStorage.getItem('portal_theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
    if (savedTheme === 'light') {
        document.documentElement.classList.add('light-mode');
    } else {
        document.documentElement.classList.remove('light-mode');
    }

    // 3. Global theme switcher functions
    window.setPortalTheme = function(theme) {
        if (document.body && document.body.classList.contains('admin-body')) {
            return; // Never apply light mode on admin side
        }
        const targetTheme = theme === 'light' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', targetTheme);
        if (targetTheme === 'light') {
            document.documentElement.classList.add('light-mode');
            if (document.body) document.body.classList.add('light-mode');
        } else {
            document.documentElement.classList.remove('light-mode');
            if (document.body) document.body.classList.remove('light-mode');
        }
        localStorage.setItem('portal_theme', targetTheme);

        // Update all toggle buttons on page
        updateThemeToggleUI(targetTheme);
    };

    window.togglePortalTheme = function() {
        const current = document.documentElement.getAttribute('data-theme') || 'dark';
        const next = current === 'dark' ? 'light' : 'dark';
        window.setPortalTheme(next);
    };

    function updateThemeToggleUI(theme) {
        const isLight = (theme === 'light');
        document.querySelectorAll('.theme-toggle-btn').forEach(btn => {
            btn.setAttribute('aria-checked', isLight ? 'true' : 'false');
            btn.setAttribute('title', isLight ? 'Current: Light Mode (Click for Dark Mode)' : 'Current: Dark Mode (Click for Light Mode)');
        });
    }

    // Sync button state on DOMContentLoaded
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            if (document.body && !document.body.classList.contains('admin-body')) {
                updateThemeToggleUI(localStorage.getItem('portal_theme') || 'dark');
            }
        });
    } else {
        if (document.body && !document.body.classList.contains('admin-body')) {
            updateThemeToggleUI(savedTheme);
        }
    }
})();
