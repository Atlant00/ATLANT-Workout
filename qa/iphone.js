// Served only on loopback by the iPhone Simulator check.
(async () => {
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const results = [];
  function assert(ok, message) {
    if (!ok) throw new Error(message);
  }
  function get(selector) {
    const element = document.querySelector(selector);
    assert(element, 'Missing ' + selector);
    return element;
  }
  function click(selector) { get(selector).click() }
  function enter(selector,value) {
    const input = get(selector);
    input.value = value;
    input.dispatchEvent(new Event('input',{bubbles:true}));
    input.dispatchEvent(new Event('change',{bubbles:true}));
    return input;
  }
  function fits(selector) {
    const box = get(selector);
    assert(box.scrollWidth <= box.clientWidth + 1, selector + ' horizontal overflow');
  }
  window.addEventListener('error', event => results.push('Script error: ' + event.message));
  async function leave(selector) {
    const form = get('#modalForm');
    click(selector);
    for (let i=0; form.isConnected && i<30; i++) await wait(50);
    const invalid = form.querySelector(':invalid');
    if (form.isConnected) assert(false, get('#sheet-title').textContent + ' still open, invalid field: ' +
      (invalid?.name ?? 'none') + ', closing: ' + !!form.closest('[inert]'));
  }
  const submit = () => leave('#modalForm [type=submit]');
  try {
    assert(/iPhone/.test(navigator.userAgent), 'Expected iPhone Safari');
    for(let i=0;i<120 && (document.querySelector('#splash') || !document.querySelector('[data-action=water]'));i++) await wait(100);
    results.push('iPhone Safari ' + innerWidth + 'x' + innerHeight);
    fits('#tabbar');
    fits('#view');
    click('[data-action=water]');
    const water = get('[name=ml]');
    assert(water.inputMode === 'numeric', 'Water keypad');
    enter('[name=ml]','250.5');
    assert(water.value === '250','Reject fraction in ml');
    enter('[name=ml]','0');
    assert(!water.checkValidity(),'Positive volume');
    click('[data-water="330"]');
    assert(water.checkValidity() && water.value === '330','Quick volume');
    fits('.sheet-fields');
    await submit();
    assert(!document.querySelector('#modalForm'), 'Water sheet closed');
    results.push('Water and quick buttons');
    click('[data-action=weight]');
    const kg = enter('[name=value]','70,25');
    assert(kg.inputMode === 'decimal' && kg.value === '70.25','Decimal separator');
    assert(parseFloat(getComputedStyle(kg).fontSize) >= 16, 'Input size');
    enter('[name=value]','-42');
    assert(kg.value === '70.25','Negative weight');
    await submit();
    assert(!document.querySelector('#modalForm'),'Weight sheet closed');
    results.push('Decimal weight and validation');
    click('[data-tab=training]');
    click('[data-action=program]');
    enter('[name=name]','Test');
    click('[name=days]');
    fits('.weekday-picks');
    await submit();
    click('[data-action^="start:"]');
    enter('[name=exname]','Test');
    assert(get('[name=sets]').inputMode === 'numeric','Set keypad');
    assert(get('[name=reps]').inputMode === 'numeric','Reps keypad');
    assert(get('[name=weight]').inputMode === 'decimal','Weight keypad');
    enter('[name=sets]','2');
    enter('[name=reps]','8');
    enter('[name=weight]','10,5');
    fits('.exercise-inputs');
    await submit();
    const row = get('.set-row');
    fits('.set-row');
    assert(row.querySelector('[data-set-weight]').value === '10.5','Saved set weight');
    enter('[data-set-weight]','12,5');
    enter('[data-set-reps]','7.5');
    assert(get('[data-set-reps]').value === '8','Whole reps');
    click('[data-action^="addset:"]');
    assert(get('[data-set-weight]').value === '12.5' && document.querySelectorAll('.set-row').length === 3,'Add set');
    await leave('[data-action=close]');
    assert(!get('#appShell').inert,'Shell interactive');
    results.push('Program, sets, reps, reopening and closing');
    click('[data-tab=tournaments]');
    const search = enter('#tournamentSearch','Test');
    assert(search === get('#tournamentSearch'),'Search kept its field');
    click('[data-tab=profile]');
    assert(get('[data-goal=water]').inputMode === 'numeric','Water goal');
    assert(get('[data-goal=weight]').inputMode === 'decimal','Weight goal');
    fits('#view');
    results.push('Navigation, tournament search and goals');
    results.push('PASS');
  } catch (error) {
    results.push('FAIL ' + error.message + ' ' + error.stack);
  }
  await fetch('/result',{method:'POST',body:results.join('\n')});
})();
