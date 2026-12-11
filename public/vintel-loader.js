(function () {
    var loader = document.getElementById('vt-loader');
    if (!loader) return;

    var fill = loader.querySelector('.vt-loader__progress-fill');
    var percent = loader.querySelector('.vt-loader__percent');
    var progressBar = loader.querySelector('[role="progressbar"]');
    var progress = 0;
    var isDone = false;

    function draw(value) {
        var current = Math.floor(value);
        fill.style.width = current + '%';
        percent.textContent = current + '%';
        progressBar.setAttribute('aria-valuenow', current);
    }

    var interval = window.setInterval(function () {
        progress = Math.min(90, progress + (90 - progress) * 0.04 + 0.2);
        draw(progress);
    }, 120);

    function finish() {
        if (isDone) return;
        isDone = true;
        window.clearInterval(interval);
        draw(100);
        window.setTimeout(function () {
            loader.classList.add('vt-hide');
        }, 450);
        window.setTimeout(function () {
            loader.remove();
        }, 1200);
    }

    window.addEventListener('vintel:app-ready', finish, { once: true });
    window.setTimeout(finish, 15000);
})();
