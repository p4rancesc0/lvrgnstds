/* On an iPad all the settings fit on the screen. On a phone they scroll: there is no scrollbar,
   the edge fades out where there is more to see. */
'use strict';

(() => {
  const box = document.querySelector('.settings-inner');
  function edges(){
    box.classList.toggle('more-above', box.scrollTop > 4);
    box.classList.toggle('more-below', box.scrollHeight - box.clientHeight - box.scrollTop > 4);
  }
  box.addEventListener('scroll', edges, { passive: true });
  const watch = new ResizeObserver(edges);
  watch.observe(box);
  box.querySelectorAll('.set-card').forEach(card => watch.observe(card));
})();
