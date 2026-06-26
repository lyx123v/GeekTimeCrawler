// ==UserScript==
// @name         极客时间专栏一键打包下载
// @namespace    https://github.com/lyx123v
// @version      1.1.0
// @description  在极客时间专栏文章页一键下载当前课程全部文章，打包为以课程名命名的 ZIP（Markdown）
// @author       L
// @match        *://time.geekbang.org/column/article/*
// @match        *://time.geekbang.org/column/intro/*
// @include      *://time.geekbang.org/column/article/*
// @include      *://time.geekbang.org/column/intro/*
// @grant        GM_addElement
// @grant        GM_addStyle
// @grant        unsafeWindow
// @run-at       document-end
// @connect      time.geekbang.org
// @connect      unpkg.com
// @connect      cdn.jsdelivr.net
// ==/UserScript==

(function () {
    'use strict';

    const API_BASE = 'https://time.geekbang.org/serv';
    const REQUEST_DELAY_MS = 5000;
    const ARTICLE_PAGE_SIZE = 100;
    const SAVE_BTN_ID = 'save_btn';
    const PACK_BTN_ID = 'geekbang_pack_btn';
    const MODAL_ID = 'geekbang_pack_modal';
    const LOADING_ID = 'geekbang_pack_loading';

    const LIB_CDN = {
        showdown: [
            'https://cdn.jsdelivr.net/npm/showdown@2.1.0/dist/showdown.min.js',
            'https://unpkg.com/showdown@2.1.0/dist/showdown.min.js',
        ],
        jszip: [
            'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js',
            'https://unpkg.com/jszip@3.10.1/dist/jszip.min.js',
        ],
    };

    let mdConverter = null;

    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    const injectStyles = () => {
        GM_addStyle(`
            #${SAVE_BTN_ID}, #${PACK_BTN_ID} {
                position: fixed !important;
                right: 2em !important;
                border-radius: 50% !important;
                background-color: #f6f7f9 !important;
                height: 38px !important;
                width: 38px !important;
                text-align: center !important;
                line-height: 38px !important;
                border: 1px solid #e0e0e0 !important;
                cursor: pointer !important;
                z-index: 2147483647 !important;
                font-size: 14px !important;
                color: #333 !important;
                box-shadow: 0 2px 8px rgba(0,0,0,.12) !important;
                user-select: none !important;
                display: block !important;
                visibility: visible !important;
                opacity: 1 !important;
                pointer-events: auto !important;
                margin: 0 !important;
                padding: 0 !important;
                box-sizing: border-box !important;
            }
            #${SAVE_BTN_ID} {
                bottom: 2em !important;
            }
            #${PACK_BTN_ID} {
                bottom: calc(2em + 46px) !important;
                font-weight: 600 !important;
                font-size: 12px !important;
            }
            #${PACK_BTN_ID}.is-busy {
                opacity: 0.7 !important;
                pointer-events: none !important;
            }

            #${MODAL_ID}, #${LOADING_ID} {
                position: fixed !important;
                inset: 0 !important;
                z-index: 2147483646 !important;
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif !important;
            }
            #${MODAL_ID} {
                background: rgba(0, 0, 0, 0.45) !important;
            }
            #${MODAL_ID} .gb-panel {
                background: #fff !important;
                border-radius: 10px !important;
                width: min(560px, 92vw) !important;
                max-height: 80vh !important;
                display: flex !important;
                flex-direction: column !important;
                box-shadow: 0 8px 32px rgba(0, 0, 0, 0.18) !important;
                overflow: hidden !important;
            }
            #${MODAL_ID} .gb-header {
                padding: 16px 20px 12px !important;
                border-bottom: 1px solid #eee !important;
                flex-shrink: 0 !important;
            }
            #${MODAL_ID} .gb-title {
                font-size: 16px !important;
                font-weight: 600 !important;
                color: #222 !important;
                margin: 0 0 4px !important;
            }
            #${MODAL_ID} .gb-subtitle {
                font-size: 12px !important;
                color: #888 !important;
                margin: 0 !important;
            }
            #${MODAL_ID} .gb-toolbar {
                padding: 8px 20px !important;
                display: flex !important;
                gap: 8px !important;
                align-items: center !important;
                border-bottom: 1px solid #f0f0f0 !important;
                flex-shrink: 0 !important;
            }
            #${MODAL_ID} .gb-toolbar button {
                font-size: 12px !important;
                padding: 4px 10px !important;
                border: 1px solid #ddd !important;
                border-radius: 4px !important;
                background: #fafafa !important;
                cursor: pointer !important;
                color: #333 !important;
            }
            #${MODAL_ID} .gb-toolbar button:hover {
                background: #f0f0f0 !important;
            }
            #${MODAL_ID} .gb-count {
                margin-left: auto !important;
                font-size: 12px !important;
                color: #666 !important;
            }
            #${MODAL_ID} .gb-list {
                flex: 1 !important;
                overflow-y: auto !important;
                padding: 8px 0 !important;
                min-height: 120px !important;
            }
            #${MODAL_ID} .gb-item {
                display: flex !important;
                align-items: flex-start !important;
                gap: 10px !important;
                padding: 8px 20px !important;
                cursor: pointer !important;
                font-size: 13px !important;
                color: #333 !important;
                line-height: 1.4 !important;
            }
            #${MODAL_ID} .gb-item:hover {
                background: #f7f8fa !important;
            }
            #${MODAL_ID} .gb-item input {
                margin-top: 3px !important;
                flex-shrink: 0 !important;
                cursor: pointer !important;
            }
            #${MODAL_ID} .gb-item-index {
                flex-shrink: 0 !important;
                color: #999 !important;
                width: 28px !important;
                text-align: right !important;
            }
            #${MODAL_ID} .gb-item-title {
                flex: 1 !important;
            }
            #${MODAL_ID} .gb-footer {
                padding: 12px 20px !important;
                border-top: 1px solid #eee !important;
                display: flex !important;
                justify-content: flex-end !important;
                gap: 10px !important;
                flex-shrink: 0 !important;
            }
            #${MODAL_ID} .gb-footer button {
                padding: 8px 18px !important;
                border-radius: 6px !important;
                font-size: 13px !important;
                cursor: pointer !important;
                border: none !important;
            }
            #${MODAL_ID} .gb-btn-cancel {
                background: #f0f0f0 !important;
                color: #555 !important;
            }
            #${MODAL_ID} .gb-btn-download {
                background: #fa8919 !important;
                color: #fff !important;
                font-weight: 600 !important;
            }
            #${MODAL_ID} .gb-btn-download:disabled {
                opacity: 0.5 !important;
                cursor: not-allowed !important;
            }
            #${MODAL_ID} .gb-loading-hint {
                padding: 40px 20px !important;
                text-align: center !important;
                color: #888 !important;
                font-size: 14px !important;
            }
            #${MODAL_ID} .gb-spinner {
                display: inline-block !important;
                width: 20px !important;
                height: 20px !important;
                border: 2px solid #eee !important;
                border-top-color: #fa8919 !important;
                border-radius: 50% !important;
                animation: gb-spin 0.8s linear infinite !important;
                vertical-align: middle !important;
                margin-right: 8px !important;
            }
            @keyframes gb-spin {
                to { transform: rotate(360deg); }
            }

            #${LOADING_ID} {
                background: rgba(0, 0, 0, 0.55) !important;
                flex-direction: column !important;
                gap: 16px !important;
            }
            #${LOADING_ID} .gb-loading-box {
                background: #fff !important;
                border-radius: 10px !important;
                padding: 28px 36px !important;
                min-width: 280px !important;
                text-align: center !important;
                box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2) !important;
            }
            #${LOADING_ID} .gb-loading-spinner {
                width: 36px !important;
                height: 36px !important;
                border: 3px solid #eee !important;
                border-top-color: #fa8919 !important;
                border-radius: 50% !important;
                animation: gb-spin 0.8s linear infinite !important;
                margin: 0 auto 16px !important;
            }
            #${LOADING_ID} .gb-loading-text {
                font-size: 15px !important;
                color: #333 !important;
                font-weight: 600 !important;
                margin: 0 0 8px !important;
            }
            #${LOADING_ID} .gb-loading-detail {
                font-size: 12px !important;
                color: #888 !important;
                margin: 0 0 12px !important;
                word-break: break-all !important;
            }
            #${LOADING_ID} .gb-progress-bar {
                height: 6px !important;
                background: #eee !important;
                border-radius: 3px !important;
                overflow: hidden !important;
            }
            #${LOADING_ID} .gb-progress-fill {
                height: 100% !important;
                background: #fa8919 !important;
                border-radius: 3px !important;
                transition: width 0.3s ease !important;
                width: 0 !important;
            }
            #${LOADING_ID} .gb-wait-hint {
                font-size: 11px !important;
                color: #aaa !important;
                margin-top: 10px !important;
            }
        `);
    };

    const getMountParent = () =>
        document.querySelector('#app') || document.body || document.documentElement;

    const pageWin = () => (typeof unsafeWindow !== 'undefined' ? unsafeWindow : window);

    const addPageElement = (tag, attrs) => {
        const parent = getMountParent();
        if (typeof GM_addElement === 'function') {
            try {
                return GM_addElement(parent, tag, attrs);
            } catch (e) {
                console.warn('[极客打包] GM_addElement 失败', e);
            }
        }
        const el = document.createElement(tag);
        Object.entries(attrs || {}).forEach(([k, v]) => {
            if (k === 'textContent') el.textContent = v;
            else if (k === 'title') el.title = v;
            else el.setAttribute(k, v);
        });
        parent.appendChild(el);
        return el;
    };

    const loadScript = (urls) =>
        new Promise((resolve, reject) => {
            const list = Array.isArray(urls) ? urls : [urls];
            const tryNext = (i) => {
                if (i >= list.length) {
                    reject(new Error('脚本库加载失败，请检查网络'));
                    return;
                }
                const s = document.createElement('script');
                s.src = list[i];
                s.async = true;
                s.onload = () => resolve();
                s.onerror = () => {
                    s.remove();
                    tryNext(i + 1);
                };
                (document.head || document.documentElement).appendChild(s);
            };
            tryNext(0);
        });

    const ensureLibs = async () => {
        const win = pageWin();
        if (!win.showdown) await loadScript(LIB_CDN.showdown);
        if (!win.JSZip) await loadScript(LIB_CDN.jszip);
        if (!mdConverter) mdConverter = new win.showdown.Converter();
    };

    const safeFilename = (name, maxLen = 120) => {
        const cleaned = String(name)
            .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
            .replace(/\s+/g, ' ')
            .trim();
        if (!cleaned) return 'untitled';
        return cleaned.length > maxLen ? cleaned.slice(0, maxLen) : cleaned;
    };

    const getAidFromUrl = () => {
        const m = location.pathname.match(/\/column\/article\/(\d+)/);
        return m ? m[1] : null;
    };

    const getCidFromUrl = () => {
        const m = location.pathname.match(/\/column\/intro\/(\d+)/);
        return m ? m[1] : null;
    };

    const formatApiError = (json) => {
        const err = json?.error;
        if (err == null || err === false) return '';
        if (Array.isArray(err)) {
            if (!err.length) return '';
            return err
                .map((e) =>
                    typeof e === 'object' ? e.msg || e.message || JSON.stringify(e) : String(e)
                )
                .join('; ');
        }
        if (typeof err === 'string') return err;
        if (typeof err === 'object') {
            const msg = err.msg ?? err.message ?? err.desc;
            if (msg != null && msg !== '') return String(msg);
            if (!Object.keys(err).length) return '';
            return JSON.stringify(err);
        }
        return String(err);
    };

    const apiPost = async (path, body) => {
        const win = pageWin();
        const res = await win.fetch(`${API_BASE}${path}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Referer: location.href,
            },
            credentials: 'include',
            body: JSON.stringify(body),
        });
        let json;
        try {
            json = await res.json();
        } catch {
            throw new Error(`响应解析失败 (HTTP ${res.status})`);
        }
        if (typeof json.code === 'number' && json.code !== 0) {
            throw new Error(formatApiError(json) || json.msg || `请求失败 (code=${json.code})`);
        }
        if (!res.ok && json.data == null) {
            throw new Error(formatApiError(json) || `HTTP ${res.status}`);
        }
        const apiErr = formatApiError(json);
        if (apiErr && json.data == null) {
            throw new Error(apiErr);
        }
        return json.data;
    };

    const unwrapArticleList = (data) => {
        if (Array.isArray(data)) return data;
        if (data && Array.isArray(data.list)) return data.list;
        return [];
    };

    const pickCidFromPage = () => {
        const win = pageWin();
        const candidates = [win.__INITIAL_STATE__, win.__NUXT__, win.__NEXT_DATA__];
        for (const root of candidates) {
            if (!root) continue;
            const stack = [root];
            const seen = new Set();
            while (stack.length) {
                const cur = stack.pop();
                if (!cur || typeof cur !== 'object' || seen.has(cur)) continue;
                seen.add(cur);
                if (typeof cur.cid === 'number' || typeof cur.cid === 'string') return String(cur.cid);
                if (typeof cur.column_id === 'number' || typeof cur.column_id === 'string') {
                    return String(cur.column_id);
                }
                for (const v of Object.values(cur)) {
                    if (v && typeof v === 'object') stack.push(v);
                }
            }
        }
        const intro = location.pathname.match(/\/column\/intro\/(\d+)/);
        return intro ? intro[1] : null;
    };

    const fetchCurrentArticleMarkdown = async () => {
        await ensureLibs();
        const aid = getAidFromUrl();
        if (!aid) throw new Error('当前页面不是文章页');
        const data = await apiPost('/v1/article', {
            id: aid,
            include_neighbors: true,
            is_freelyread: true,
        });
        const title = data.article_title || `article-${aid}`;
        const md = mdConverter.makeMarkdown(`<h1>${title}</h1>${data.article_content || ''}`);
        return { title, md };
    };

    const resolveColumnContext = async () => {
        let cid = getCidFromUrl() || pickCidFromPage();
        let columnTitle =
            document.querySelector('.ColumnInfo_columnName_DR8sE')?.textContent?.trim() || '';

        if (!cid) {
            const aid = getAidFromUrl();
            if (!aid) throw new Error('无法解析文章 ID');
            const article = await apiPost('/v1/article', {
                id: aid,
                include_neighbors: true,
                is_freelyread: true,
            });
            cid = article.cid ?? article.column_id;
            columnTitle =
                columnTitle || article.column_title || article.product_name || '';
            if (!cid) throw new Error('无法获取专栏 ID，请确认已登录且已购买');
        }

        if (!columnTitle) {
            try {
                const info = await apiPost('/v3/column/info', { cid: Number(cid) });
                columnTitle = info.title || info.column_title || info.product_name || info.name || '';
            } catch {
                /* ignore */
            }
        }
        if (!columnTitle) {
            try {
                const intro = await apiPost('/v1/column/intro', { cid: Number(cid) });
                columnTitle = intro.column_title || intro.title || intro.product_name || '';
            } catch {
                /* ignore */
            }
        }
        if (!columnTitle) columnTitle = `专栏-${cid}`;
        return { cid: String(cid), columnTitle };
    };

    const fetchAllArticleMetas = async (cid) => {
        const all = [];
        let prev = 0;
        while (true) {
            const data = await apiPost('/v1/column/articles', {
                cid: Number(cid),
                size: ARTICLE_PAGE_SIZE,
                prev,
                order: 'earliest',
                sample: false,
            });
            const list = unwrapArticleList(data);
            if (!list.length) break;
            all.push(...list);
            if (list.length < ARTICLE_PAGE_SIZE) break;
            prev = list[list.length - 1].score;
            await sleep(300);
        }
        return all;
    };

    const fetchArticleMarkdown = async (articleId, fallbackTitle) => {
        const data = await apiPost('/v1/article', {
            id: String(articleId),
            include_neighbors: true,
            is_freelyread: true,
        });
        const title = data.article_title || fallbackTitle || `article-${articleId}`;
        const md = mdConverter.makeMarkdown(`<h1>${title}</h1>${data.article_content || ''}`);
        return { title, md };
    };

    const downloadBlob = (blob, filename) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        a.click();
        URL.revokeObjectURL(a.href);
    };

    const setPackBtnState = (btn, text, busy) => {
        btn.textContent = text;
        btn.classList.toggle('is-busy', !!busy);
    };

    /* ---------- Loading 遮罩 ---------- */

    const showLoading = (text, detail, progress) => {
        let el = document.getElementById(LOADING_ID);
        if (!el) {
            el = addPageElement('div', { id: LOADING_ID });
            el.innerHTML = `
                <div class="gb-loading-box">
                    <div class="gb-loading-spinner"></div>
                    <p class="gb-loading-text"></p>
                    <p class="gb-loading-detail"></p>
                    <div class="gb-progress-bar"><div class="gb-progress-fill"></div></div>
                    <p class="gb-wait-hint">每篇下载间隔 ${REQUEST_DELAY_MS / 1000} 秒，请勿关闭页面</p>
                </div>
            `;
        }
        el.style.display = 'flex';
        el.querySelector('.gb-loading-text').textContent = text || '下载中…';
        el.querySelector('.gb-loading-detail').textContent = detail || '';
        el.querySelector('.gb-progress-fill').style.width = `${Math.min(100, Math.max(0, progress || 0))}%`;
    };

    const hideLoading = () => {
        const el = document.getElementById(LOADING_ID);
        if (el) el.style.display = 'none';
    };

    /* ---------- 选择列表弹窗 ---------- */

    const closeModal = () => {
        const el = document.getElementById(MODAL_ID);
        if (el) el.remove();
    };

    const updateSelectedCount = (modal) => {
        const checked = modal.querySelectorAll('.gb-item input:checked').length;
        const total = modal.querySelectorAll('.gb-item input').length;
        modal.querySelector('.gb-count').textContent = `已选 ${checked} / ${total} 篇`;
        modal.querySelector('.gb-btn-download').disabled = checked === 0;
    };

    const renderArticleList = (modal, metas) => {
        const listEl = modal.querySelector('.gb-list');
        listEl.innerHTML = metas
            .map(
                (meta, i) => `
            <label class="gb-item" data-id="${meta.id}">
                <input type="checkbox" checked value="${meta.id}" />
                <span class="gb-item-index">${String(i + 1).padStart(3, '0')}</span>
                <span class="gb-item-title">${meta.article_title || `文章-${meta.id}`}</span>
            </label>
        `
            )
            .join('');
        updateSelectedCount(modal);
    };

    const openSelectModal = async (btn) => {
        closeModal();
        setPackBtnState(btn, '…', true);

        const modal = addPageElement('div', { id: MODAL_ID });
        modal.innerHTML = `
            <div class="gb-panel">
                <div class="gb-header">
                    <p class="gb-title">选择要下载的文章</p>
                    <p class="gb-subtitle gb-column-name">加载中…</p>
                </div>
                <div class="gb-toolbar" style="display:none">
                    <button type="button" class="gb-select-all">全选</button>
                    <button type="button" class="gb-deselect-all">全不选</button>
                    <button type="button" class="gb-invert">反选</button>
                    <span class="gb-count">已选 0 / 0 篇</span>
                </div>
                <div class="gb-list">
                    <div class="gb-loading-hint"><span class="gb-spinner"></span>正在加载文章列表…</div>
                </div>
                <div class="gb-footer">
                    <button type="button" class="gb-btn-cancel">取消</button>
                    <button type="button" class="gb-btn-download" disabled>下载并打包</button>
                </div>
            </div>
        `;

        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal();
        });
        modal.querySelector('.gb-btn-cancel').addEventListener('click', closeModal);

        let columnTitle = '';
        let metas = [];

        try {
            await ensureLibs();
            const ctx = await resolveColumnContext();
            columnTitle = ctx.columnTitle;
            modal.querySelector('.gb-column-name').textContent = columnTitle;
            metas = await fetchAllArticleMetas(ctx.cid);
            if (!metas.length) throw new Error('该专栏没有文章');

            modal.querySelector('.gb-toolbar').style.display = 'flex';
            renderArticleList(modal, metas);

            modal.querySelector('.gb-select-all').addEventListener('click', () => {
                modal.querySelectorAll('.gb-item input').forEach((cb) => (cb.checked = true));
                updateSelectedCount(modal);
            });
            modal.querySelector('.gb-deselect-all').addEventListener('click', () => {
                modal.querySelectorAll('.gb-item input').forEach((cb) => (cb.checked = false));
                updateSelectedCount(modal);
            });
            modal.querySelector('.gb-invert').addEventListener('click', () => {
                modal.querySelectorAll('.gb-item input').forEach((cb) => (cb.checked = !cb.checked));
                updateSelectedCount(modal);
            });
            modal.querySelector('.gb-list').addEventListener('change', (e) => {
                if (e.target.matches('input[type=checkbox]')) updateSelectedCount(modal);
            });

            modal.querySelector('.gb-btn-download').addEventListener('click', async () => {
                const selectedIds = new Set(
                    [...modal.querySelectorAll('.gb-item input:checked')].map((cb) => cb.value)
                );
                const selected = metas.filter((m) => selectedIds.has(String(m.id)));
                if (!selected.length) return;

                closeModal();
                try {
                    await downloadSelectedArticles(btn, selected, columnTitle);
                } catch (e) {
                    console.error('[极客打包]', e);
                    alert(`打包失败：${e.message || String(e)}`);
                    setPackBtnState(btn, '打包', false);
                }
            });
        } catch (e) {
            closeModal();
            throw e;
        } finally {
            setPackBtnState(btn, '打包', false);
        }
    };

    /* ---------- 下载选中文章并打包 ---------- */

    const downloadSelectedArticles = async (btn, metas, columnTitle) => {
        setPackBtnState(btn, '…', true);
        await ensureLibs();

        const zip = new (pageWin().JSZip)();
        const folderName = safeFilename(columnTitle);
        const folder = zip.folder(folderName);
        const failed = [];
        const total = metas.length;

        showLoading('准备下载…', `共 ${total} 篇文章`, 0);

        for (let i = 0; i < metas.length; i++) {
            const meta = metas[i];
            const title = meta.article_title || `article-${meta.id}`;
            const pct = Math.round((i / total) * 100);

            showLoading(
                `正在下载 ${i + 1} / ${total}`,
                title,
                pct
            );
            setPackBtnState(btn, `${i + 1}/${total}`, true);

            try {
                const { title: fetchedTitle, md } = await fetchArticleMarkdown(meta.id, title);
                const fileName = `${String(i + 1).padStart(3, '0')}-${safeFilename(fetchedTitle, 80)}.md`;
                folder.file(fileName, md);
            } catch (e) {
                failed.push({ id: meta.id, title, reason: e.message || String(e) });
            }

            if (i < metas.length - 1) {
                showLoading(
                    `等待 ${REQUEST_DELAY_MS / 1000} 秒后下载下一篇…`,
                    `已完成 ${i + 1} / ${total}`,
                    Math.round(((i + 1) / total) * 100)
                );
                await sleep(REQUEST_DELAY_MS);
            }
        }

        if (failed.length === total) {
            hideLoading();
            throw new Error('全部下载失败，请检查登录与购买权限');
        }

        if (failed.length) {
            const lines = failed.map((f) => `- [${f.id}] ${f.title}: ${f.reason}`).join('\n');
            folder.file('_下载失败.txt', lines + '\n');
        }

        showLoading('正在压缩 ZIP…', `成功 ${total - failed.length} 篇，失败 ${failed.length} 篇`, 95);
        setPackBtnState(btn, '压', true);

        const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
        downloadBlob(zipBlob, `${folderName}.zip`);

        showLoading('下载完成！', `${folderName}.zip`, 100);
        await sleep(1200);
        hideLoading();

        setPackBtnState(btn, '好', false);
        setTimeout(() => setPackBtnState(btn, '打包', false), 2500);
    };

    const createCircleBtn = (id, label, title, onClick) => {
        let btn = document.getElementById(id);
        if (btn) return btn;

        btn = addPageElement('div', {
            id,
            textContent: label,
            title,
            role: 'button',
        });
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            onClick(btn);
        });
        return btn;
    };

    const mountButtons = () => {
        injectStyles();

        createCircleBtn(SAVE_BTN_ID, '存', '保存当前文章为 Markdown', async (btn) => {
            const old = btn.textContent;
            btn.textContent = '…';
            btn.style.pointerEvents = 'none';
            try {
                const { title, md } = await fetchCurrentArticleMarkdown();
                downloadBlob(new Blob([md], { type: 'text/markdown' }), `${safeFilename(title)}.md`);
            } catch (e) {
                alert(`保存失败：${e.message || e}`);
            } finally {
                btn.textContent = old;
                btn.style.pointerEvents = 'auto';
            }
        });

        createCircleBtn(PACK_BTN_ID, '打包', '选择文章并打包下载（ZIP）', async (btn) => {
            try {
                await openSelectModal(btn);
            } catch (e) {
                console.error('[极客打包]', e);
                alert(`打开列表失败：${e.message || String(e)}`);
                setPackBtnState(btn, '打包', false);
            }
        });

        console.info('[极客打包] 按钮已挂载 → #app 或 body', {
            save: !!document.getElementById(SAVE_BTN_ID),
            pack: !!document.getElementById(PACK_BTN_ID),
        });
    };

    const ensureButtons = () => {
        try {
            if (!document.getElementById(SAVE_BTN_ID) || !document.getElementById(PACK_BTN_ID)) {
                mountButtons();
            }
        } catch (e) {
            console.error('[极客打包] 挂载异常', e);
        }
    };

    ensureButtons();

    let remountTimer = 0;
    const scheduleRemount = () => {
        clearTimeout(remountTimer);
        remountTimer = setTimeout(ensureButtons, 200);
    };

    window.addEventListener('popstate', scheduleRemount);
    window.addEventListener('hashchange', scheduleRemount);

    const obs = new MutationObserver(() => {
        if (!document.getElementById(SAVE_BTN_ID) || !document.getElementById(PACK_BTN_ID)) {
            scheduleRemount();
        }
    });
    if (document.documentElement) {
        obs.observe(document.documentElement, { childList: true, subtree: true });
    }

    let n = 0;
    const timer = setInterval(() => {
        ensureButtons();
        if (++n >= 20) clearInterval(timer);
    }, 1500);
})();
