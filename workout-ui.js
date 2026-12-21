// ATLANT Workout 1.1 • Touch controls shared by the standalone and release builds.
const WorkoutUI = (() => {
  'use strict';
  const html = document.documentElement;
  const root = document.getElementById('modalRoot');
  const shell = document.getElementById('appShell');
  const view = document.getElementById('view');
  const bar = document.getElementById('tabbar');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const keyboardField = 'input:not([type=checkbox],[type=file],[type=date]),textarea';
  const numeric = 'input[data-quantity]';
  const previous = new WeakMap();
  let labelId = 0;

  // Keep the iOS keyboard. Text fields allow both decimal separators, even on paste.
  function prepare(container) {
    for (const input of container.querySelectorAll('input[type=number]')) {
      const key = input.dataset.goal || input.name ||
        (input.hasAttribute('data-set-reps') ? 'reps' : 'weight');
      const whole = ['sets','reps','ml','water','year'].includes(key);
      const value = input.value;
      input.type = 'text';
      input.inputMode = whole ? 'numeric' : 'decimal';
      input.dataset.quantity = key;
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.value = value;
      previous.set(input, value);
    }
    for (const field of container.querySelectorAll('.field')) {
      const label = field.querySelector(':scope > label:not([for])');
      const control = field.querySelector(':scope > :is(input,textarea,select)');
      if (!label || !control) continue;
      if (!control.id) control.id = 'workout-field-' + (++labelId);
      label.htmlFor = control.id;
    }
  }

  function allowed(input, text) {
    const whole = input.inputMode === 'numeric';
    if (!(whole ? /^\d*$/ : /^\d*(?:[.,]\d*)?$/).test(text)) return false;
    if (input.dataset.quantity === 'year' && text.length > 4) return false;
    const value = Number(text.replace(',', '.'));
    if (!whole && /^[.,]$/.test(text)) return true;
    return value <= (input.dataset.quantity === 'sets' ? 10000 : Number.MAX_SAFE_INTEGER);
  }

  function validate(input) {
    const raw = input.value.replace(',', '.');
    const min = Number(input.min || 0);
    let error = '';
    if (raw && (!allowed(input,raw) || !Number.isFinite(Number(raw)))) {
      error = 'Введи число';
    } else if (raw && input.dataset.quantity === 'year' && !/^[1-9]\d{3}$/.test(raw)) {
      error = 'Укажи год четырьмя цифрами';
    } else if (raw && Number(raw) < min) {
      error = 'Минимальное значение — ' + min;
    }
    input.setCustomValidity(error);
    return !error && input.validity.valid;
  }

  function normalize(input) {
    if (!validate(input)) return false;
    if (input.value) {
      input.value = input.value.replace(',', '.').replace(/^\./, '0.').replace(/\.$/, '');
    }
    previous.set(input, input.value);
    return true;
  }

  function check(container) {
    for (const input of container.querySelectorAll(numeric)) {
      if (!normalize(input)) {
        input.focus();
        input.reportValidity();
        return false;
      }
    }
    return true;
  }

  document.addEventListener('beforeinput', event => {
    const input = event.target;
    if (!input.matches(numeric) || event.isComposing) return;
    previous.set(input, input.value);
    if (!event.inputType?.startsWith('insert')) return;
    const text = event.data ?? event.dataTransfer?.getData('text/plain');
    if (text == null) return;
    const next = input.value.slice(0,input.selectionStart) + text + input.value.slice(input.selectionEnd);
    if (!allowed(input,next)) event.preventDefault();
  }, true);

  document.addEventListener('input', event => {
    const input = event.target;
    if (!input.matches(numeric) || event.isComposing) return;
    if (!allowed(input,input.value)) input.value = previous.get(input) ?? '';
    previous.set(input, input.value);
    validate(input);
  }, true);

  // The workout editor saves on change. Normalize before its existing listener runs.
  document.addEventListener('change', event => {
    const input = event.target;
    if (input.matches(numeric) && !normalize(input)) event.stopImmediatePropagation();
  }, true);

  document.addEventListener('submit', event => {
    if (event.target.id !== 'modalForm' || check(event.target)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  // Size the bottom sheet to the visible area above the native keyboard.
  const viewport = window.visualViewport;
  let frame = 0;
  function fit() {
    frame = 0;
    const active = document.activeElement;
    const editing = active?.matches(keyboardField);
    const height = viewport?.height ?? innerHeight;
    const top = viewport?.offsetTop ?? 0;
    const keyboard = !!editing && innerHeight - height > 90 && (!viewport || viewport.scale === 1);
    html.classList.toggle('keyboard-open', keyboard);
    html.style.setProperty('--visible-height', height + 'px');
    html.style.setProperty('--visible-top', top + 'px');
    if (!editing) return;
    const form = active.closest('.sheet-fields');
    const box = active.getBoundingClientRect();
    const region = form?.getBoundingClientRect();
    const low = Math.min(top + height, region?.bottom ?? Infinity) - 10;
    const high = Math.max(top, region?.top ?? 0) + 10;
    const delta = box.bottom > low ? box.bottom - low : Math.min(0,box.top - high);
    if (!delta) return;
    if (form) form.scrollTop += delta;
    else if (!active.closest('dialog')) window.scrollBy(0,delta);
  }
  function queueFit() {
    if (!frame) frame = requestAnimationFrame(fit);
  }
  viewport?.addEventListener('resize',queueFit);
  viewport?.addEventListener('scroll',queueFit);
  window.addEventListener('resize',queueFit);
  document.addEventListener('focusin',queueFit);
  document.addEventListener('focusout',queueFit);
  queueFit();

  const positions = new Map();
  let currentTab;
  function beforeRender(tab) {
    if (currentTab && currentTab !== tab) positions.set(currentTab, Math.max(0,scrollY));
  }
  function afterRender(tab) {
    prepare(view);
    if (tab === currentTab) return;
    if (currentTab) {
      window.scrollTo(0,positions.get(tab) || 0);
      if (!reduced.matches) view.animate(
        [{opacity:.65,transform:'translateY(5px)'},{opacity:1,transform:'none'}],
        {duration:170,easing:'ease-out'}
      );
    }
    currentTab = tab;
  }

  // Swipe on the bar only. Leave page scrolling and iOS edge gestures alone.
  let start, suppressClickUntil = 0;
  bar.addEventListener('pointerdown', e => {
    if (e.isPrimary && e.pointerType === 'touch') start = {id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  bar.addEventListener('pointercancel', () => {start = null});
  bar.addEventListener('pointerup', e => {
    if (start?.id !== e.pointerId) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    start = null;
    if (Math.abs(dx) < 38 || Math.abs(dx) < Math.abs(dy)*1.6) return;
    suppressClickUntil = performance.now() + 350;
    const tabs = [...bar.querySelectorAll('[data-tab]')];
    const index = tabs.findIndex(b => b.classList.contains('active'));
    tabs[index - Math.sign(dx)]?.click();
  });
  bar.addEventListener('click', e => {
    if (e.isTrusted && e.detail && performance.now() < suppressClickUntil) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },true);

  let opener, originalInert, dirty = false;
  function dismiss() {
    if (dirty && !confirm('Закрыть без сохранения изменений?')) return false;
    close();
    return true;
  }
  function close() {
    const backdrop = root.firstElementChild;
    if (!backdrop || backdrop.inert) return;
    if (backdrop.contains(document.activeElement)) document.activeElement.blur();
    backdrop.inert = true;
    let fallback;
    const finish = () => {
      clearTimeout(fallback);
      if (root.firstElementChild !== backdrop) return;
      backdrop.remove();
      html.classList.remove('workout-open');
      shell.inert = originalInert;
      if (opener?.isConnected && !opener.matches(keyboardField)) opener.focus({preventScroll:true});
      opener = null;
      queueFit();
    };
    if (reduced.matches || document.hidden) return finish();
    // WebKit can pause animation timelines. Never leave the app inert waiting on a frame.
    fallback = setTimeout(finish, 240);
    const sheet = backdrop.firstElementChild;
    sheet.animate([{transform:getComputedStyle(sheet).transform},{transform:'translateY(100%)'}],
      {duration:185,easing:'ease-in',fill:'forwards'});
    backdrop.animate([{opacity:1},{opacity:0}],{duration:185,fill:'forwards'}).finished.then(finish,finish);
  }

  function enablePull(handle, sheet) {
    let drag;
    const reset = () => {
      drag = null;
      sheet.style.transform = '';
      sheet.classList.remove('pulling');
    };
    handle.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return;
      drag = {id:e.pointerId, y:e.clientY};
      handle.setPointerCapture(e.pointerId);
      sheet.classList.add('pulling');
    });
    handle.addEventListener('pointermove', e => {
      if (drag?.id !== e.pointerId || reduced.matches) return;
      sheet.style.transform = 'translateY(' + Math.max(0,e.clientY-drag.y) + 'px)';
    });
    handle.addEventListener('pointerup', e => {
      if (drag?.id !== e.pointerId) return;
      if (e.clientY-drag.y >= 72 && dismiss()) return;
      reset();
    });
    handle.addEventListener('pointercancel', reset);
  }

  function open(title,body,submit = 'Сохранить') {
    const last = root.querySelector('.sheet-fields');
    const scroll = last && last.querySelector('.workout-editor') ? last.scrollTop : 0;
    if (!last) {
      originalInert = shell.inert;
      opener = document.activeElement;
      if (opener?.matches(keyboardField)) opener.blur();
      shell.inert = true;
      html.classList.add('workout-open');
    }
    dirty = false;
    root.innerHTML = '<div class="modal-backdrop"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabindex="-1">' +
      '<header class="sheet-header"><h2 id="sheet-title">' + title + '</h2></header>' +
      '<form id="modalForm"><div class="sheet-fields">' + body + '</div>' +
      '<div class="modal-actions"><button type="button" class="secondary" data-action="close">Отмена</button>' +
      '<button class="primary" type="submit">' + submit + '</button></div></form></section></div>';
    const backdrop = root.firstElementChild;
    const sheet = backdrop.firstElementChild;
    const fields = sheet.querySelector('.sheet-fields');
    prepare(fields);
    if (last) backdrop.classList.add('replacing');
    if (!fields.querySelector('.workout-editor')) {
      const mark = () => {dirty = true};
      fields.addEventListener('input',mark);
      fields.addEventListener('change',mark);
    }
    backdrop.addEventListener('click', e => {if (e.target === backdrop) dismiss()});
    backdrop.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault();
        dismiss();
      }
    });
    enablePull(sheet.querySelector('.sheet-header'),sheet);
    sheet.focus({preventScroll:true});
    fields.scrollTop = scroll;
    queueFit();
  }
  return {open,close,dismiss,prepare,check,beforeRender,afterRender};
})();
