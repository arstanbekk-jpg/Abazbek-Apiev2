'use strict';

const page = document.body.dataset.page;
const root = page === 'home' ? './' : '../';
const languages = ['ru', 'kg', 'en'];
const params = new URLSearchParams(location.search);
const main = document.querySelector('#main');

function readStorage(key, fallback) {
    try {
        const value = localStorage.getItem(key);
        return value === null ? fallback : JSON.parse(value);
    } catch {
        return fallback;
    }
}

function saveStorage(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // The site remains usable when browser storage is blocked.
    }
}

let language = readStorage('apiev-language', 'ru');
if (!languages.includes(language)) language = 'ru';
const storedFavorites = readStorage('apiev-favorites', []);
let favorites = new Set(Array.isArray(storedFavorites) ? storedFavorites.filter(id => artworks.some(work => work.id === id)) : []);
const filters = { search: '', category: '', status: '', sort: 'newest' };
let currentWork = artworks.find(work => String(work.id) === params.get('id'));
let contactEdited = false;

const t = key => translations[key]?.[languages.indexOf(language)] ?? key;
const localized = values => Array.isArray(values) ? values[languages.indexOf(language)] : values[language] ?? values.ru;
const path = (name, query = '') => page === 'home' && name === 'gallery' ? '#gallery' : root + (name === 'home' ? 'index.html' : 'pages/' + name + '.html') + query;
const imagePath = work => root + 'images/artwork-' + String(work.id).padStart(2, '0') + '.png';
const title = work => localized(work.title);
const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));


// Общие элементы уже находятся в HTML. Запоминаем русский текст для возврата с другого языка.
const original = new WeakMap();
function labelThemeButton() {
    const toggle = document.querySelector('.theme-toggle');
    toggle.title = t(document.documentElement.dataset.theme === 'light' ? 'toDark' : 'toLight');
    toggle.setAttribute('aria-label', toggle.title);
}
document.addEventListener('themechange', labelThemeButton);
function translatePage() {
    labelThemeButton();
    document.documentElement.lang = language === 'kg' ? 'ky' : language;
    document.title = t(page) + ' — Abazbek Apiev';
    document.querySelectorAll('[data-i18n]').forEach(element => {
        if (!original.has(element)) original.set(element, element.closest('#options') ? translations[element.dataset.i18n][0] : element.textContent);
        element.textContent = language === 'ru' ? original.get(element) : t(element.dataset.i18n);
    });
    for (const attribute of ['aria-label', 'placeholder', 'alt', 'title']) {
        document.querySelectorAll('[data-' + attribute + ']').forEach(element => {
            element.setAttribute(attribute, t(element.getAttribute('data-' + attribute)));
        });
    }
    document.querySelector('.language-picker summary span').textContent = language.toUpperCase();
    document.querySelector('.wordmark').setAttribute('aria-label', 'Abazbek Apiev — ' + t('home'));
    document.querySelectorAll('[data-lang]').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.lang === language));
    });
    const more = document.querySelector('.more-shows');
    if (more) {
        more.ontoggle = () => {
            more.querySelector('summary span').textContent = t(more.open ? 'collapse' : 'allExhibitions');
        };
        more.ontoggle();
    }
    document.querySelectorAll('[data-event]').forEach(row => {
        const event = exhibitions[row.dataset.event];
        if (!event) return;
        row.querySelector('h3').textContent = localized(event.name);
        row.querySelector('.exhibition-city').textContent = localized(event.city);
    });
}

function setupMenu() {
    const menu = document.querySelector('.menu-button');
    const picker = document.querySelector('.language-picker');
    const wide = matchMedia('(min-width: 701px)');
    function resetPicker() { picker.open = wide.matches; }
    resetPicker();
    wide.addEventListener('change', resetPicker);
    function closeMenu() {
        menu.setAttribute('aria-expanded', 'false');
        document.querySelector('#navigation').classList.remove('is-open');
    }
    document.addEventListener('click', e => {
        if (!picker.contains(e.target)) resetPicker();
        if (!e.target.closest('#navigation, .menu-button')) closeMenu();
    });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') resetPicker();
    });
    document.querySelector('#navigation').addEventListener('click', e => {
        if (e.target.closest('a')) closeMenu();
    });
    if (page === 'home') {
        const updateNav = () => {
            const current = location.hash || '#hero';
            document.querySelectorAll('#navigation a').forEach(a => {
                if (a.hash && a.hash === current) a.setAttribute('aria-current','location');
                else a.removeAttribute('aria-current');
            });
        };
        window.addEventListener('hashchange', updateNav);
        updateNav();
    }
    document.querySelector('.menu-button').addEventListener('click', event => {
        const button = event.currentTarget;
        const open = button.getAttribute('aria-expanded') === 'true';
        button.setAttribute('aria-expanded', String(!open));
        document.querySelector('#navigation').classList.toggle('is-open', !open);
    });
    document.querySelectorAll('[data-lang]').forEach(button => button.addEventListener('click', () => {
        language = button.dataset.lang;
        saveStorage('apiev-language', language);
        render();
        resetPicker();
        if (matchMedia('(max-width: 700px)').matches) picker.querySelector('summary').focus();
        else button.focus({preventScroll:true});
    }));
}

function favoriteButton(work) {
    const saved = favorites.has(work.id);
    return `<button type="button" class="favorite-button ${saved ? 'is-saved' : ''}" data-favorite="${work.id}" aria-label="${t(saved ? 'unsave' : 'save')}" aria-pressed="${saved}" title="${t(saved ? 'unsave' : 'save')}"><svg class="heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C7 16.8 2 13.6 2 8.5c0-5.6 6.8-7.4 10-2.8 3.2-4.6 10-2.8 10 2.8 0 5.1-5 8.3-10 12.5Z"/></svg></button>`;
}

function priceText(work) {
    if (work.status === 'sold' || !Number.isFinite(work.priceUSD)) return '';
    const usd = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 0
    });
    return t('estimate') + ' · ' + usd.format(work.priceUSD);
}

function card(work) {
    return `<article class="art-card">
        <div class="art-image">
            <a href="${path('artwork', '?id=' + work.id)}"><img src="${imagePath(work)}" alt="${escape(title(work))}" loading="lazy" decoding="async"></a>
            ${favoriteButton(work)}
        </div>
        <div class="art-info">
            <div class="art-meta"><span>${work.year} · ${t('technique')}</span><span class="status ${work.status}">${t(work.status)}</span></div>
            <h3><a href="${path('artwork', '?id=' + work.id)}">${escape(title(work))}</a></h3>
            <p>${work.size} ${t('cm')}</p>
            <a class="work-price" href="${path('artwork', '?id=' + work.id)}">${priceText(work) || t('viewWork')} <span aria-hidden="true">→</span></a>
        </div>
    </article>`;
}


// Слайдер и подборка на главной.
let slideIndex = 0;
function renderHome() {
    const slides = artworks.filter(work => work.status !== 'sold');
    document.querySelector('#art-count').textContent = slides.length;
    document.querySelector('#show-count').textContent = exhibitions.length;
    if (!slides.length) slides.push(artworks[0]);
    main.querySelector('.slide-controls').hidden = slides.length < 2;
    const hero = main.querySelector('.showcase');
    const caption = hero.querySelector('#caption');
    const openWork = hero.querySelector('.cover-open');

    const film = hero.querySelector('.film');
    film.replaceChildren();
    const thumbs = slides.map((work, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.title = title(work);
        const thumb = new Image();
        thumb.alt = title(work);
        thumb.onerror = () => { thumb.onerror = null; thumb.src = imagePath(work); };
        thumb.src = imagePath(work).replace('images/', 'images/thumb/').replace('.png','.webp');
        button.append(thumb);
        button.onclick = () => showSlide(i - slideIndex);
        film.append(button);
        return button;
    });
    let start;
    hero.ontouchstart = e => {
        start = e.touches.length === 1 && !e.target.closest('.film') ? e.touches[0] : null;
    };
    hero.ontouchend = e => {
        if (!start) return;
        const dx = e.changedTouches[0].clientX - start.clientX;
        const dy = e.changedTouches[0].clientY - start.clientY;
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)*1.5) showSlide(dx < 0 ? 1 : -1);
        start = null;
    };
    function showSlide(step) {
        slideIndex = (slideIndex + step + slides.length) % slides.length;
        const work = slides[slideIndex];
        const image = new Image();
        image.alt = title(work);
        image.draggable = false;
        image.src = imagePath(work);
        image.className = 'canvas canvas-' + work.id;
        openWork.querySelector('.canvas').replaceWith(image);
        thumbs.forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === slideIndex)));
        const active = thumbs[slideIndex];
        if (film.contains(document.activeElement)) active.focus({preventScroll: true});
        film.scrollLeft = active.offsetLeft - (film.clientWidth - active.offsetWidth)/2;
        openWork.href = path('artwork', '?id=' + work.id);
        openWork.setAttribute('aria-label', t('viewWork') + ' · ' + title(work));
        openWork.title = t('viewWork');
        caption.innerHTML = `<div><strong>${escape(title(work))}</strong><span>${t('technique')} · ${work.size} ${t('cm')}</span></div><span class="badge">${t(work.status)}</span>`;
        hero.querySelector('#position').textContent = (slideIndex+1) + ' / ' + slides.length;
    }

    hero.querySelectorAll('[data-step]').forEach(button => {
        button.onclick = () => showSlide(Number(button.dataset.step));
    });
    hero.onkeydown = event => {
        if (event.key === 'ArrowLeft') showSlide(-1);
        if (event.key === 'ArrowRight') showSlide(1);
    };
    showSlide(0);
}

// Фильтры подключаются один раз.
function setupCatalog() {
    const category = document.querySelector('#category');
    if (category) {
        const genres = document.createElement('div');
        genres.className = 'genres';
        const names = { '': 'allGenres', portrait: 'portraits', historical: 'shortHistory', painting: 'painting' };
        for (const option of category.options) {
            const button = document.createElement('button');
            button.type = 'button';
            button.dataset.genre = option.value;
            button.dataset.i18n = names[option.value] || option.dataset.i18n;
            button.textContent = translations[button.dataset.i18n][0];
            button.onclick = () => {
                category.value = option.value;
                category.dispatchEvent(new Event('change'));
            };
            genres.append(button);
        }
        category.parentElement.hidden = true;
        document.querySelector('.filterbar').prepend(genres);
    }
    const bar = document.querySelector('.results-bar');
    const views = document.createElement('div');
    views.className = 'views';
    views.innerHTML = ['grid','list'].map(view =>
        `<button type="button" data-view="${view}" data-aria-label="${view}" data-title="${view}"></button>`).join('');
    bar.append(views);
    function setView(view) {
        document.querySelector('#catalog-results').classList.toggle('list', view === 'list');
        for (const button of views.children) button.setAttribute('aria-pressed', String(button.dataset.view === view));
    }
    setView(readStorage('apiev-view', 'grid') === 'list' ? 'list' : 'grid');
    views.onclick = e => {
        if (!e.target.dataset.view) return;
        saveStorage('apiev-view', e.target.dataset.view);
        setView(e.target.dataset.view);
    };
    for (const id of ['search', 'category', 'status', 'sort']) {
        document.getElementById(id)?.addEventListener(id === 'search' ? 'input' : 'change', event => {
            filters[id] = event.target.value;
            updateCatalog();
        });
    }
    document.querySelector('#reset').addEventListener('click', () => {
        Object.assign(filters, { search: '', category: '', status: '', sort: 'newest' });

        for (const [key, value] of Object.entries(filters)) {
            const field = document.getElementById(key);
            if (field) field.value = value;
        }
        updateCatalog();
        document.querySelector('#search').focus();
    });
}

function updateCatalog() {
    let works = artworks.filter(work => page === 'archive' ? work.status === 'sold' : page === 'favorites' ? favorites.has(work.id) : work.status !== 'sold');
    document.querySelectorAll('[data-genre]').forEach(button =>
        button.setAttribute('aria-pressed', String(button.dataset.genre === filters.category)));
    const initialCount = works.length;
    document.querySelector('.filterbar').hidden = !initialCount;
    document.querySelector('.results-bar').hidden = !initialCount;
    document.querySelector('#reset').hidden = !filters.search && !filters.category && !filters.status && filters.sort === 'newest';
    const search = filters.search.trim().toLocaleLowerCase();
    works = works.filter(work => (!filters.category || work.category === filters.category) &&
        (!filters.status || work.status === filters.status) &&
        (!search || [...Object.values(work.title), String(work.year)].some(value => value.toLocaleLowerCase().includes(search))));
    works.sort((a,b) => {
        if (filters.sort === 'low' || filters.sort === 'high') {
            const unpriced = work => work.status === 'sold' || !Number.isFinite(work.priceUSD);
            if (unpriced(a) || unpriced(b)) return Number(unpriced(a)) - Number(unpriced(b));
            return (a.priceUSD - b.priceUSD) * (filters.sort === 'low' ? 1 : -1);
        }
        return filters.sort === 'oldest' ? a.year - b.year : b.year - a.year;
    });
    document.querySelector('#result-count').textContent = t('found') + ' ' + works.length;
    document.querySelector('#catalog-results').innerHTML = works.length
        ? `<div class="art-grid">${works.map(card).join('')}</div>`
        : `<div class="empty-state"><p>${t(initialCount === 0 && page !== 'gallery' ? page + 'Empty' : 'noResults')}</p><a class="button button-dark" href="${path('gallery')}">${t('explore')}</a></div>`;
}


// Без JS все работы доступны на странице по якорям.
// С JS показываем выбранное полотно и обновляем данные из каталога.
function renderArtwork() {
    const work = currentWork;
    const article = main.querySelector('article[id^="work-"]');
    const relatedSection = main.querySelector('section.section');
    article.hidden = !work;
    relatedSection.hidden = !work;
    document.querySelector('#missing').hidden = Boolean(work);
    if (!work) return;

    const sold = work.status === 'sold';
    document.title = title(work) + ' — Abazbek Apiev';
    article.id = 'work-' + work.id;
    const back = article.querySelector('.breadcrumb');
    back.href = path(sold ? 'archive' : 'gallery');
    back.textContent = t(sold ? 'archive' : 'backGallery');
    article.querySelector('.work-title').textContent = title(work);
    article.querySelector('.detail-year').textContent = work.year + ' · ' + t('technique');
    const hasPrice = !sold && Number.isFinite(work.priceUSD);
    article.querySelector('.price-row').hidden = !hasPrice;
    const amount = hasPrice ? '≈ $' + work.priceUSD.toLocaleString('en-US') : '';
    const values = [work.year, t('technique'), work.size + ' ' + t('cm'), t(work.category), t(work.status), amount];
    article.querySelectorAll('dd').forEach((field, i) => field.textContent = values[i]);
    const link = article.querySelector('.detail-actions a');
    link.href = path('contacts', '?id=' + work.id + '#contact-form');
    link.textContent = t(sold ? 'inquireStory' : 'inquire');
    article.querySelector('.favorite-button').outerHTML = favoriteButton(work);
    const artistStory = work.story?.[language]?.trim();
    article.querySelector('.story-caption').hidden = !!artistStory;
    article.querySelector('.story p').textContent = artistStory || t('storyUnknown');
    const dialog = document.querySelector('#lightbox');
    dialog.setAttribute('aria-label', title(work));
    for (const image of [article.querySelector('img'), dialog.querySelector('img')]) {
        image.src = imagePath(work);
        image.alt = title(work);
    }
    const related = artworks.filter(item => item.id !== work.id && item.status !== 'sold');
    relatedSection.querySelector('.art-grid').innerHTML = related.slice(0, 3).map(card).join('');
    article.querySelector('.zoom').onclick = () => {
        dialog.showModal();
        fitViewer();
    };
    const sequence = artworks.filter(item => (item.status === 'sold') === sold);
    if (sequence.length > 1) {
        const index = sequence.indexOf(work);
        const controls = document.createElement('div');
        controls.className = 'neighbors';
        for (const step of [-1,1]) {
            const target = sequence[(index + step + sequence.length) % sequence.length];
            const link = document.createElement('a');
            link.href = path('artwork', '?id=' + target.id);
            link.setAttribute('aria-label', t(step < 0 ? 'previous' : 'next'));
            link.innerHTML = '<svg class="arrow" viewBox="0 0 26 24" aria-hidden="true"><path d="M2 12h22m-8-8 8 8-8 8"/></svg>';
            link.title = link.getAttribute('aria-label') + ' · ' + title(target);
            controls.append(link);
        }
        article.querySelector('.neighbors')?.remove();
        back.after(controls);
    }
    document.querySelector('#close-lightbox').onclick = () => dialog.close();
    dialog.onclick = event => {
        if (event.target === dialog) dialog.close();
    };
}

let fitViewer;
function setupViewer() {
    const dialog = document.querySelector('#lightbox');
    const stage = dialog.querySelector('.viewer-stage');
    const image = stage.querySelector('img');
    let scale = 1;
    function zoom(value, x = stage.clientWidth / 2, y = stage.clientHeight / 2) {
        const old = image.getBoundingClientRect();
        const area = stage.getBoundingClientRect();
        const fx = (area.left + x - old.left) / old.width || 0;
        const fy = (area.top + y - old.top) / old.height || 0;
        scale = Math.max(1, Math.min(5, value));
        const fit = Math.min(stage.clientWidth / image.naturalWidth, stage.clientHeight / image.naturalHeight);
        if (!Number.isFinite(fit)) return;
        image.style.width = image.naturalWidth * fit * scale + 'px';
        image.style.height = image.naturalHeight * fit * scale + 'px';
        stage.scrollLeft = image.width * fx - x;
        stage.scrollTop = image.height * fy - y;
        stage.classList.toggle('magnified', scale > 1);
        dialog.querySelector('[data-zoom="0"]').textContent = Math.round(scale*100) + '%';
        dialog.querySelector('[data-zoom="-1"]').disabled = scale <= 1;
        dialog.querySelector('[data-zoom="1"]').disabled = scale >= 5;
    }
    fitViewer = () => zoom(1);
    new ResizeObserver(() => { if (dialog.open) fitViewer(); }).observe(stage);
    image.onload = () => { if (dialog.open) fitViewer(); };
    dialog.querySelectorAll('[data-zoom]').forEach(btn => btn.onclick = () => {
        const delta = Number(btn.dataset.zoom);
        zoom(delta ? scale + delta * 0.5 : 1);
    });
    dialog.onkeydown = e => {
        if (['+','=','-','0'].includes(e.key)) zoom(e.key === '0' ? 1 : scale + (e.key === '-' ? -.5 : .5));
    };
    const point = e => {
        const rect = stage.getBoundingClientRect();
        return [e.clientX-rect.left, e.clientY-rect.top];
    };
    stage.onwheel = e => {
        e.preventDefault();
        zoom(scale - Math.sign(e.deltaY)*0.25, ...point(e));
    };
    let drag, moved;
    image.onpointerdown = e => {
        moved = false;
        if (e.pointerType !== 'mouse' || scale === 1) return;
        drag = [e.clientX, e.clientY, stage.scrollLeft, stage.scrollTop];
        image.setPointerCapture(e.pointerId);
    };
    image.onpointermove = e => {
        if (!drag) return;
        const dx = e.clientX - drag[0], dy = e.clientY - drag[1];
        if (Math.hypot(dx,dy) > 3) moved = true;
        stage.scrollTo(drag[2]-dx, drag[3]-dy);
    };
    image.onlostpointercapture = () => { drag = null; };
    image.onclick = e => { if (!moved) zoom(scale === 1 ? 2 : 1, ...point(e)); };
    stage.onclick = e => { if (e.target === stage) dialog.close(); };
}

let stage=0;
const optionIcons={
    payCard:'M2 5h20v14H2z M2 10h20 M6 15h3',
    payBank:'M3 8h17l-4-4 M21 16H4l4 4',
    payCash:'M2 5h20v14H2z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M5 12h.5 M18 12h.5',
    pickup:'M3 10v10h18V10 M2 10l2-6h16l2 6H2 M9 20v-6h6v6',
    courier:'M2 17V5h13v12H8 M15 9h4l3 4v4h-2 M4 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0 M16 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0'
};
function choices(name,keys){
    return `<fieldset class="choice-group ${name}"><legend data-i18n="${name}">${t(name)}</legend><div>
        ${keys.map(key=>`<label class="option">
            <input type="radio" name="${name}" value="${key}" required>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${optionIcons[key]}" stroke-linejoin="round" stroke-linecap="round"/></svg>
            <span class="option-text"><span data-i18n="${key}">${t(key)}</span>${name==='handoff'?'<small data-i18n="'+key+'Hint">'+t(key+'Hint')+'</small>':''}</span></label>`).join('')}
        </div></fieldset>`;
}
function validPhone(value){
    if(!/^\+?[0-9(][0-9 ()-]*[0-9]$/.test(value)) return false;
    const digits=value.replace(/\D/g,'');
    if(digits.startsWith('996')) return digits.length===12;
    if(value.startsWith('+')) return !digits.startsWith('0')&&digits.length>=8&&digits.length<=15;
    return digits.length>=9 && digits.length<=15;
}
function updatePaymentNote(){
    const key=document.querySelector('#contact-form').elements.payment.value;
    const help={payCard:'cardInfo',payBank:'bankInfo',payCash:'cashInfo'};
    document.querySelector('#flow-note').textContent=t(help[key]||'agreement');
}
function deliveryFields(){
    const city=document.querySelector('#city');
    const courier=document.querySelector('[name="handoff"]:checked')?.value==='courier';
    city.required=courier;
    city.disabled=!courier;
    city.parentElement.hidden=!courier;
}
function workLabel(work){
    const name=title(work);
    const quoted=name.startsWith('«')?name:language==='en'?'“'+name+'”':'«'+name+'»';
    return quoted+' ('+work.year+')';
}
function requestDetails(el,withOptions){
    const fields=[['name',el.name.value.trim()],['replyTo',el.reply.value.trim()]];
    if(withOptions){
        fields.push(['shortPay',t(el.payment.value)],['shortReceive',t(el.handoff.value)]);
        if(el.handoff.value==='courier') fields.push(['cityLabel',el.city.value.trim()]);
    }
    fields.push(['message',el.message.value.trim()]);
    return fields;
}
function renderContacts(){
    const form=document.querySelector('#contact-form');
    const el=form.elements;
    const picker=el.painting;
    const choice=picker.value;
    while(picker.options.length>2) picker.remove(2);
    artworks.forEach(work=>picker.add(new Option(title(work),work.id)));
    picker.value=choice;
    currentWork=artworks.find(work=>String(work.id)===choice);
    if(!contactEdited){
        el.message.value=choice==='custom'?t('customMessage'):currentWork?
            t('inquiryText')+' '+workLabel(currentWork)+
            (currentWork.status==='sold'?t('inquiryEnd'):'. '+t('confirmPrice')):'';
    }
    document.querySelector('.contacts-layout').classList.add('inquiry');
    const sections=['contact-fields','options','review','receipt'];
    form.classList.toggle('reviewing',stage===2);
    form.classList.toggle('choosing',stage===1);
    form.querySelector('.example-label').hidden=stage!==3;
    sections.forEach((id,i)=>{
        const panel=document.getElementById(id);
        panel.hidden=i!==stage;
        if(i<2) panel.disabled=panel.hidden;
    });
    const steps=form.querySelectorAll('.flow-progress li');
    steps.forEach((li,i)=>{
        li.classList.toggle('passed',stage>i);
        li.querySelector('button').disabled=stage===3||i>=stage;
        if(i===stage) li.setAttribute('aria-current','step');
        else li.removeAttribute('aria-current');
    });
    form.querySelector('#flow-title').textContent=t(['formTitle','optionsStage','checkTitle','receiptTitle'][stage]);
    const back=form.querySelector('#prev-step');
    back.hidden=stage===0;
    form.querySelector('#request-whatsapp').hidden=stage!==0&&stage!==2;
    back.textContent=t(stage===3?'anotherRequest':'goBack');
    const send=form.querySelector('#request-send');
    send.textContent=t(['sendRequest','reviewBtn','websiteSubmit','toGallery'][stage]);
    const info=form.querySelector('#work-info');
    info.hidden=stage===0||stage===3;
    const painting=picker.selectedOptions[0].textContent;
    const priced=currentWork?.priceUSD&&currentWork.status!=='sold';
    const price=priced?'≈ $'+currentWork.priceUSD.toLocaleString('en-US'):t('byAgreement');
    info.innerHTML=(currentWork?`<img src="${imagePath(currentWork)}" alt="">`:'')+
        `<div><strong>${escape(painting)}</strong>${currentWork?`<small>${currentWork.year} · ${escape(currentWork.size)} ${t('cm')}</small>`:''}</div>
        <span class="chosen-price"><small>${t(priced?'estimate':'priceLater')}</small><strong>${price}</strong></span>`;
    deliveryFields();
    const review=form.querySelector('#review');
    if(stage===2){
        const fields=requestDetails(el,true);
        review.innerHTML='<dl>'+fields.map(([key,val])=>`<div><dt>${t(key)}</dt><dd>${escape(val)}</dd></div>`).join('')+'</dl>';
    }else review.replaceChildren();
    const note=form.querySelector('#flow-note');
    note.hidden=stage===3;
    note.textContent=note.hidden?'':t(['formHelp','agreement','reviewHelp'][stage]);
    if(stage===1) updatePaymentNote();
    const card=form.querySelector('#inbox-card');
    card.replaceChildren();
    if(stage===3){
        const details=requestDetails(el,true);
        const message=details.pop()[1];
        const contact=details.splice(0,2).map(([,v])=>v).join(' · ');
        const terms=details.map(([,v])=>v).join(' · ');
        card.innerHTML='<strong>'+escape(painting)+'</strong><p>'+escape(contact)+'</p>'+
            '<p class="inbox-terms">'+escape(terms)+'</p><p class="inbox-message">'+escape(message)+'</p>';
    }
    const err=form.querySelector('#form-error');
    if(!err.hidden) err.textContent=t(err.dataset.key);
    form.hidden=false;
}
function setupForm(){
    const form=document.querySelector('#contact-form');
    const el=form.elements;
    const err=form.querySelector('#form-error');
    form.querySelector('#options').innerHTML=choices('payment',['payCard','payBank','payCash'])+
        choices('handoff',['pickup','courier'])+
        `<label class="city-field" hidden><span data-i18n="cityLabel">${t('cityLabel')}</span><input name="city" id="city" maxlength="100" autocomplete="address-level2" data-placeholder="cityHint" aria-describedby="city-info"><small id="city-info" data-i18n="cityInfo">${t('cityInfo')}</small></label>`;
    function initialSelection(){
        el.painting.value=params.get('order')==='custom'?'custom':params.get('id')||'';
        if(el.painting.selectedIndex<0) el.painting.selectedIndex=0;
    }
    artworks.forEach(w=>el.painting.add(new Option(title(w),w.id)));
    initialSelection();
    function clearError(){
        err.hidden=true;
        form.querySelectorAll('[aria-invalid]').forEach(input=>{
            input.removeAttribute('aria-invalid');
            if(input===el.city) input.setAttribute('aria-describedby','city-info');
            else input.removeAttribute('aria-describedby');
        });
    }
    function invalid(input,key){
        clearError();
        err.hidden=false;
        err.dataset.key=key;
        err.textContent=t(key);
        input.setAttribute('aria-invalid','true');
        input.setAttribute('aria-describedby','form-error');
        input.focus();
    }
    function step(n){
        clearError();
        stage=n;
        renderContacts();
        form.querySelector('#flow-title').focus({preventScroll:true});
        form.scrollIntoView({block:'start'});
    }
    form.querySelectorAll('.flow-progress button').forEach((button,i)=>{
        button.onclick=()=>{if(stage<3&&i<stage) step(i);};
    });
    el.painting.onchange=()=>{
        if(!el.message.value.trim()) contactEdited=false;
        renderContacts();
    };
    form.oninput=event=>{
        clearError();
        if(event.target===el.message) contactEdited=true;
        if(event.target.name==='handoff') deliveryFields();
        if(event.target.name==='payment') updatePaymentNote();
    };
    form.querySelector('#prev-step').onclick=()=>{
        if(stage!==3) return step(stage-1);
        form.reset();
        contactEdited=false;
        initialSelection();
        step(0);
    };
    function validateContact(){
        if(!el.name.value.trim()) return invalid(el.name,'missingFields');
        if(!validPhone(el.reply.value.trim())) return invalid(el.reply,'badContact');
        if(!el.message.value.trim()) return invalid(el.message,'missingFields');
        return true;
    }
    form.querySelector('#request-whatsapp').onclick=()=>{
        if(stage!==0&&stage!==2) return;
        if(stage===0&&!validateContact()) return;
        const fields=requestDetails(el,stage===2);
        const message=fields.pop()[1];
        const work=currentWork?workLabel(currentWork):el.painting.selectedOptions[0].textContent;
        if(el.painting.value&&!message.includes(work)) fields.unshift(['pickLabel',work]);
        const lines=fields.map(([key,value])=>t(key==='name'?'sender':key)+': '+value);
        const target=new URL(document.querySelector('.reach a[href^="https://wa.me/"]').href);
        target.searchParams.set('text',[message,'',...lines].join('\n'));
        window.open(target.href,'_blank','noopener,noreferrer');
    };
    form.onsubmit=event=>{
        event.preventDefault();
        if(stage===3){
            location.href=path('gallery');
            return;
        }
        if(stage===0){
            if(!validateContact()) return;
        }else if(stage===1){
            if(!el.payment.value) return invalid(el.payment[0],'pickPay');
            if(!el.handoff.value) return invalid(el.handoff[0],'pickDelivery');
            if(el.handoff.value==='courier'&&!el.city.value.trim()) return invalid(el.city,'cityError');

        }
        step(stage+1);
    };
}

function render() {
    translatePage();
    document.querySelector('#favorite-count').textContent = favorites.size;
    if (page === 'home') renderHome();
    if (page === 'artwork') renderArtwork();
    if (document.querySelector('#contact-form')) renderContacts();
    if (document.querySelector('#catalog-results')) updateCatalog();
}

main.addEventListener('click', event => {
    if (event.target.closest('.empty-state a') && page === 'home') document.querySelector('#reset').click();
    const button = event.target.closest('[data-favorite]');
    if (!button) return;
    const id = Number(button.dataset.favorite);
    if (favorites.has(id)) favorites.delete(id); else favorites.add(id);
    saveStorage('apiev-favorites', [...favorites]);
    document.querySelector('#favorite-count').textContent = favorites.size;
    if (page === 'favorites') {
        updateCatalog();
        const focusTarget = document.querySelector('.empty-state a') || document.querySelector('#result-count');
        focusTarget.setAttribute('tabindex', '-1');
        focusTarget.focus();
    } else {
        const saved = favorites.has(id);
        document.querySelectorAll(`[data-favorite="${id}"]`).forEach(element => {
            element.classList.toggle('is-saved', saved);
            element.setAttribute('aria-pressed', String(saved));
            element.setAttribute('aria-label', t(saved ? 'unsave' : 'save'));
            element.title = t(saved ? 'unsave' : 'save');

        });
    }
});

document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
        document.querySelector('#navigation')?.classList.remove('is-open');
        document.querySelector('.menu-button')?.setAttribute('aria-expanded', 'false');
    }
});


setupMenu();
if (document.querySelector('#contact-form')) setupForm();
if (document.querySelector('#catalog-results')) setupCatalog();
if (page === 'artwork') {
    setupViewer();
    const articles = main.querySelectorAll('article[id^="work-"]');
    const chosen = document.getElementById('work-' + currentWork?.id) || articles[0];
    articles.forEach(article => {
        if (article !== chosen) article.remove();
    });
}
render();

