(function () {
    const FAV_KEY = 'nz_atelier_favorites_v1';
    const CART_KEY = 'nz_atelier_cart_v1';

    // Настройки Telegram-бота для получения заказов
    const TG_BOT_TOKEN = '9142212670:AAFcPeR8ZuiwHXLhcbudohmF2YzW2jD5FE8';
    const TG_CHAT_ID = '899788236';

    function loadList(key) {
        try {
            const raw = localStorage.getItem(key);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch (e) {
            return [];
        }
    }

    function saveList(key, list) {
        try {
            localStorage.setItem(key, JSON.stringify(list));
        } catch (e) {
            // Игнорируем ошибки хранилища
        }
    }

    function parsePrice(text) {
        if (!text) return 0;
        const cleaned = text.replace(/\s+/g, '').replace(/[^\d.,]/g, '').replace(',', '.');
        const num = parseFloat(cleaned);
        return Number.isNaN(num) ? 0 : Math.round(num);
    }

    function formatPrice(num) {
        const formatted = Math.round(num).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
        return formatted + ' грн';
    }

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function makeProductId(title, image, price) {
        return (title || '').trim().toLowerCase() + '|' + (image || '').trim() + '|' + String(price || 0);
    }

    function extractProductData(card) {
        const titleEl = card.querySelector('.product-title');
        const priceEl = card.querySelector('.product-price');
        const imgEl = card.querySelector('.product-image-wrap img, .product-img-wrap img');

        const title = titleEl ? titleEl.textContent.trim() : 'Виріб NZ Atelier';
        const priceText = priceEl ? priceEl.textContent.trim() : '0';
        const price = parsePrice(priceText);
        const image = imgEl ? (imgEl.getAttribute('src') || '') : '';
        const id = makeProductId(title, image, price);

        return { id, title, price, image, qty: 1 };
    }

    function updateHeaderBadges() {
        const favs = loadList(FAV_KEY);
        const cart = loadList(CART_KEY);
        const cartCount = cart.reduce((sum, item) => sum + (item.qty || 1), 0);

        document.querySelectorAll('.favorite-btn .badge').forEach((badge) => {
            badge.textContent = String(favs.length);
        });

        document.querySelectorAll('.cart-btn .badge').forEach((badge) => {
            badge.textContent = String(cartCount);
        });
    }

    function syncCardButtons() {
        const favs = loadList(FAV_KEY);
        const favIds = new Set(favs.map((item) => item.id));

        document.querySelectorAll('.product-card').forEach((card) => {
            const data = extractProductData(card);
            const favBtn = card.querySelector('.product-fav-btn');
            if (favBtn) {
                const isFav = favIds.has(data.id);
                favBtn.classList.toggle('is-active', isFav);
                favBtn.setAttribute('aria-pressed', isFav ? 'true' : 'false');
            }
        });
    }

    function toggleFavorite(product) {
        const favs = loadList(FAV_KEY);
        const idx = favs.findIndex((item) => item.id === product.id);
        if (idx >= 0) {
            favs.splice(idx, 1);
        } else {
            favs.push({
                id: product.id,
                title: product.title,
                price: product.price,
                image: product.image
            });
        }
        saveList(FAV_KEY, favs);
        updateHeaderBadges();
        syncCardButtons();
        renderFavoritesPage();
    }

    function addToCart(product) {
        const cart = loadList(CART_KEY);
        const existing = cart.find((item) => item.id === product.id);
        if (existing) {
            existing.qty = (existing.qty || 1) + 1;
        } else {
            cart.push({
                id: product.id,
                title: product.title,
                price: product.price,
                image: product.image,
                qty: 1
            });
        }
        saveList(CART_KEY, cart);
        updateHeaderBadges();
        renderCartPage();
    }

    function changeCartQty(id, delta) {
        const cart = loadList(CART_KEY);
        const idx = cart.findIndex((item) => item.id === id);
        if (idx < 0) return;
        const nextQty = (cart[idx].qty || 1) + delta;
        if (nextQty <= 0) {
            cart.splice(idx, 1);
        } else {
            cart[idx].qty = nextQty;
        }
        saveList(CART_KEY, cart);
        updateHeaderBadges();
        renderCartPage();
    }

    function removeFromCart(id) {
        const cart = loadList(CART_KEY).filter((item) => item.id !== id);
        saveList(CART_KEY, cart);
        updateHeaderBadges();
        renderCartPage();
    }

    function bindCatalogEvents() {
        document.querySelectorAll('.product-fav-btn, .btn-add-cart').forEach((btn) => {
            if (btn.tagName === 'BUTTON' && !btn.getAttribute('type')) {
                btn.setAttribute('type', 'button');
            }
        });

        document.addEventListener('click', function (e) {
            const favBtn = e.target.closest('.product-fav-btn');
            if (favBtn) {
                const card = favBtn.closest('.product-card');
                if (card) {
                    e.preventDefault();
                    e.stopPropagation();
                    e.stopImmediatePropagation();
                    toggleFavorite(extractProductData(card));
                }
                return;
            }

            const addBtn = e.target.closest('.btn-add-cart');
            if (addBtn) {
                const card = addBtn.closest('.product-card');
                if (card) {
                    e.preventDefault();
                    e.stopPropagation();
                    e.stopImmediatePropagation();
                    const product = extractProductData(card);
                    addToCart(product);

                    const oldText = addBtn.textContent;
                    addBtn.textContent = 'Додано ✓';
                    addBtn.classList.add('is-added');
                    setTimeout(() => {
                        addBtn.textContent = oldText;
                        addBtn.classList.remove('is-added');
                    }, 900);
                }
            }
        }, true);
    }

    function ensureShopStyles() {
        if (document.getElementById('nz-shop-dynamic-style')) return;
        const style = document.createElement('style');
        style.id = 'nz-shop-dynamic-style';
        style.textContent = `
            .product-fav-btn.is-active {
                color: #B83A2D;
                background-color: #FFF4F2;
            }
            .product-fav-btn.is-active svg {
                fill: #B83A2D;
                stroke: #B83A2D;
            }
            .btn-add-cart.is-added {
                opacity: 0.85;
            }
            .shop-list-wrap {
                width: 100%;
                max-width: 860px;
                margin: 0 auto;
                display: flex;
                flex-direction: column;
                gap: 16px;
            }
            .shop-list-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                flex-wrap: wrap;
                gap: 12px;
                margin-bottom: 8px;
            }
            .shop-list-heading {
                font-size: 24px;
                font-weight: 500;
                color: #3C2F28;
                margin: 0;
            }
            .shop-item-card {
                background-color: #FFFFFF;
                border-radius: 16px;
                padding: 14px 18px;
                box-shadow: 0 6px 20px rgba(60, 47, 40, 0.05);
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 16px;
                flex-wrap: wrap;
            }
            .shop-item-left {
                display: flex;
                align-items: center;
                gap: 14px;
                flex: 1 1 260px;
            }
            .shop-item-img {
                width: 76px;
                height: 64px;
                object-fit: cover;
                border-radius: 10px;
                background-color: #F4E8E2;
                flex-shrink: 0;
            }
            .shop-item-title {
                font-size: 15px;
                font-weight: 500;
                color: #3C2F28;
                margin: 0 0 4px;
            }
            .shop-item-price {
                font-size: 14px;
                font-weight: 600;
                color: #6B5B52;
            }
            .shop-item-controls {
                display: flex;
                align-items: center;
                gap: 10px;
                flex-wrap: wrap;
            }
            .shop-qty-box {
                display: inline-flex;
                align-items: center;
                border: 1px solid #E5D8CF;
                border-radius: 8px;
                overflow: hidden;
            }
            .shop-qty-btn {
                width: 30px;
                height: 30px;
                border: none;
                background: #FAF6F0;
                color: #3C2F28;
                font-size: 16px;
                cursor: pointer;
            }
            .shop-qty-val {
                min-width: 28px;
                text-align: center;
                font-size: 14px;
                font-weight: 500;
                color: #3C2F28;
            }
            .shop-btn-secondary {
                background-color: #FAF6F0;
                color: #3C2F28;
                border: 1px solid #E2D3C8;
                border-radius: 8px;
                padding: 8px 12px;
                font-size: 13px;
                font-family: inherit;
                cursor: pointer;
            }
            .shop-btn-remove {
                background-color: transparent;
                color: #8C5A52;
                border: 1px solid #E8C9C4;
                border-radius: 8px;
                padding: 8px 12px;
                font-size: 13px;
                font-family: inherit;
                cursor: pointer;
            }
            .shop-summary-box {
                background-color: #FFFFFF;
                border-radius: 16px;
                padding: 20px 24px;
                box-shadow: 0 6px 20px rgba(60, 47, 40, 0.05);
                display: flex;
                justify-content: space-between;
                align-items: center;
                flex-wrap: wrap;
                gap: 16px;
            }
            .shop-total-label {
                font-size: 15px;
                color: #6B5B52;
            }
            .shop-total-sum {
                font-size: 20px;
                font-weight: 600;
                color: #3C2F28;
                margin-left: 8px;
            }
            .shop-checkout-box {
                background-color: #FFFFFF;
                border-radius: 16px;
                padding: 22px 24px;
                box-shadow: 0 6px 20px rgba(60, 47, 40, 0.05);
                display: flex;
                flex-direction: column;
                gap: 14px;
            }
            .shop-checkout-title {
                margin: 0;
                font-size: 18px;
                font-weight: 500;
                color: #3C2F28;
            }
            .shop-form-grid {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
                gap: 12px;
            }
            .shop-delivery-fields {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
                gap: 12px;
                padding: 12px;
                background-color: #FAF6F0;
                border: 1px solid #EAE0D6;
                border-radius: 12px;
            }
            .shop-input, .shop-select, .shop-textarea {
                width: 100%;
                box-sizing: border-box;
                padding: 10px 12px;
                border: 1px solid #DFCFC4;
                border-radius: 10px;
                font-family: inherit;
                font-size: 13.5px;
                color: #3C2F28;
                background-color: #FFFFFF;
            }
            .shop-textarea {
                min-height: 70px;
                resize: vertical;
            }
            .shop-success-card {
                background-color: #FFFFFF;
                border-radius: 16px;
                padding: 36px 28px;
                box-shadow: 0 6px 20px rgba(60, 47, 40, 0.05);
                text-align: center;
                max-width: 620px;
                margin: 0 auto;
            }
            .shop-success-icon {
                width: 52px;
                height: 52px;
                border-radius: 50%;
                background-color: #F4E8E2;
                color: #4A3B32;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                font-size: 24px;
                margin-bottom: 14px;
            }
            .shop-success-title {
                font-size: 21px;
                font-weight: 500;
                color: #3C2F28;
                margin: 0 0 10px;
            }
            .shop-success-text {
                font-size: 14.5px;
                color: #6B5B52;
                line-height: 1.6;
                margin: 0 0 22px;
            }
            .shop-error-text {
                color: #B83A2D;
                font-size: 13px;
                margin: 0;
            }
        `;
        document.head.appendChild(style);
    }

    function renderFavoritesPage() {
        if (!/(?:^|\/)favorites(?:\.html)?\/?$/i.test(window.location.pathname)) return;
        const main = document.querySelector('main.page-content');
        const emptyCard = main ? main.querySelector('.inner-card') : null;
        if (!main || !emptyCard) return;

        const favs = loadList(FAV_KEY);
        let listContainer = document.getElementById('nz-favorites-list');

        if (!favs.length) {
            if (listContainer) listContainer.remove();
            emptyCard.style.display = '';
            return;
        }

        emptyCard.style.display = 'none';
        if (!listContainer) {
            listContainer = document.createElement('div');
            listContainer.id = 'nz-favorites-list';
            listContainer.className = 'shop-list-wrap';
            main.appendChild(listContainer);
        }

        listContainer.innerHTML = `
            <div class="shop-list-header">
                <h1 class="shop-list-heading">Обране (${favs.length})</h1>
                <a href="index.html" class="btn-action">До каталогу</a>
            </div>
            ${favs.map((item) => `
                <div class="shop-item-card" data-id="${escapeHtml(item.id)}">
                    <div class="shop-item-left">
                        ${item.image ? `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" class="shop-item-img">` : ''}
                        <div>
                            <h2 class="shop-item-title">${escapeHtml(item.title)}</h2>
                            <div class="shop-item-price">${formatPrice(item.price)}</div>
                        </div>
                    </div>
                    <div class="shop-item-controls">
                        <button type="button" class="shop-btn-secondary js-fav-to-cart">У кошик</button>
                        <button type="button" class="shop-btn-remove js-fav-remove">Видалити</button>
                    </div>
                </div>
            `).join('')}
        `;

        listContainer.querySelectorAll('.shop-item-card').forEach((row) => {
            const id = row.getAttribute('data-id');
            const item = favs.find((x) => x.id === id);
            if (!item) return;

            const toCartBtn = row.querySelector('.js-fav-to-cart');
            const removeBtn = row.querySelector('.js-fav-remove');

            if (toCartBtn) {
                toCartBtn.addEventListener('click', () => addToCart(item));
            }
            if (removeBtn) {
                removeBtn.addEventListener('click', () => toggleFavorite(item));
            }
        });
    }

    function toAbsoluteImageUrl(imgPath) {
        if (!imgPath) return '';
        if (/^https?:\/\//i.test(imgPath)) return imgPath;
        const clean = imgPath.replace(/^\/+/, '');
        return `${window.location.origin}/${clean}`;
    }

    function buildTelegramOrderText(cart, totalSum, formValues) {
        const lines = cart.map((item, idx) => {
            const qty = item.qty || 1;
            const lineSum = (item.price || 0) * qty;
            return `${idx + 1}. ${item.title} — ${qty} шт. × ${formatPrice(item.price)} = ${formatPrice(lineSum)}`;
        });

        const deliveryLines = [`🚚 Доставка: ${formValues.deliveryLabel}`];
        if (formValues.deliveryDetails) {
            deliveryLines.push(formValues.deliveryDetails);
        }

        return [
            '🛍 Нове замовлення NZ Atelier!',
            '',
            ...lines,
            '',
            `💰 Разом до сплати: ${formatPrice(totalSum)}`,
            `👤 Ім'я: ${formValues.name}`,
            `📞 Телефон: ${formValues.phone}`,
            ...deliveryLines,
            formValues.comment ? `💬 Коментар: ${formValues.comment}` : ''
        ].filter((line, index, arr) => line !== '' || arr[index - 1] !== '').join('\n');
    }

    async function sendTextMessage(text) {
        const url = `https://api.telegram.org/bot${TG_BOT_TOKEN}/sendMessage`;
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                chat_id: TG_CHAT_ID,
                text: text
            })
        });
        const data = await response.json();
        if (!response.ok || !data.ok) {
            throw new Error(data.description || 'Telegram API error');
        }
        return data;
    }

    async function sendOrderToTelegram(text, cart) {
        const photos = cart
            .map((item) => toAbsoluteImageUrl(item.image))
            .filter(Boolean);

        // Якщо є фото — відправляємо разом із замовленням
        if (photos.length === 1) {
            try {
                const url = `https://api.telegram.org/bot${TG_BOT_TOKEN}/sendPhoto`;
                const response = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        chat_id: TG_CHAT_ID,
                        photo: photos[0],
                        caption: text
                    })
                });
                const data = await response.json();
                if (response.ok && data.ok) return data;
            } catch (e) {
                // Якщо фото не вдалося відправити — нижче піде текстом
            }
        } else if (photos.length > 1) {
            try {
                const uniquePhotos = photos.slice(0, 10);
                const media = uniquePhotos.map((photoUrl, idx) => {
                    const item = { type: 'photo', media: photoUrl };
                    if (idx === 0) item.caption = text;
                    return item;
                });
                const url = `https://api.telegram.org/bot${TG_BOT_TOKEN}/sendMediaGroup`;
                const response = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        chat_id: TG_CHAT_ID,
                        media: media
                    })
                });
                const data = await response.json();
                if (response.ok && data.ok) return data;
            } catch (e) {
                // Якщо альбом не вдалося відправити — нижче піде текстом
            }
        }

        return sendTextMessage(text);
    }

    function showOrderSuccessMessage(main, emptyCard) {
        const existingList = document.getElementById('nz-cart-list');
        if (existingList) existingList.remove();
        if (emptyCard) emptyCard.style.display = 'none';

        let successBox = document.getElementById('nz-order-success');
        if (!successBox) {
            successBox = document.createElement('div');
            successBox.id = 'nz-order-success';
            successBox.className = 'shop-success-card';
            main.appendChild(successBox);
        }

        successBox.innerHTML = `
            <div class="shop-success-icon">✓</div>
            <h1 class="shop-success-title">Дякуємо! Ваше замовлення прийнято і обробляється.</h1>
            <p class="shop-success-text">
                Ми зв'яжемось з вами протягом дня для уточнення наявності, деталей та надання реквізитів для оплати.
            </p>
            <a href="index.html" class="btn-action">Повернутися до каталогу</a>
        `;
    }

    function renderDeliveryFields(container, type) {
        if (!container) return;
        if (type === 'nova_poshta') {
            container.innerHTML = `
                <input type="text" class="shop-input" id="js-del-city" placeholder="Місто *">
                <input type="text" class="shop-input" id="js-del-branch" placeholder="Номер відділення / поштомату *">
            `;
        } else if (type === 'ukrposhta') {
            container.innerHTML = `
                <input type="text" class="shop-input" id="js-del-index" placeholder="Індекс *">
                <input type="text" class="shop-input" id="js-del-city" placeholder="Місто *">
                <input type="text" class="shop-input" id="js-del-address" placeholder="Адреса (вулиця, буд., кв.) *">
            `;
        } else if (type === 'meest') {
            container.innerHTML = `
                <input type="text" class="shop-input" id="js-del-city" placeholder="Місто *">
                <input type="text" class="shop-input" id="js-del-branch" placeholder="Номер відділення Meest *">
            `;
        } else {
            container.innerHTML = `
                <input type="text" class="shop-input" id="js-del-other" placeholder="Вкажіть зручний спосіб доставки або місто/деталі *">
            `;
        }
    }

    function renderCartPage() {
        if (!/(?:^|\/)cart(?:\.html)?\/?$/i.test(window.location.pathname)) return;
        const main = document.querySelector('main.page-content');
        const emptyCard = main ? main.querySelector('.inner-card') : null;
        if (!main || !emptyCard) return;

        const successBox = document.getElementById('nz-order-success');
        if (successBox) return;

        const cart = loadList(CART_KEY);
        let listContainer = document.getElementById('nz-cart-list');

        if (!cart.length) {
            if (listContainer) listContainer.remove();
            emptyCard.style.display = '';
            return;
        }

        emptyCard.style.display = 'none';
        if (!listContainer) {
            listContainer = document.createElement('div');
            listContainer.id = 'nz-cart-list';
            listContainer.className = 'shop-list-wrap';
            main.appendChild(listContainer);
        }

        const totalSum = cart.reduce((sum, item) => sum + (item.price || 0) * (item.qty || 1), 0);

        listContainer.innerHTML = `
            <div class="shop-list-header">
                <h1 class="shop-list-heading">Ваш кошик</h1>
                <a href="index.html" class="shop-btn-secondary" style="text-decoration:none;">Продовжити покупки</a>
            </div>
            ${cart.map((item) => `
                <div class="shop-item-card" data-id="${escapeHtml(item.id)}">
                    <div class="shop-item-left">
                        ${item.image ? `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" class="shop-item-img">` : ''}
                        <div>
                            <h2 class="shop-item-title">${escapeHtml(item.title)}</h2>
                            <div class="shop-item-price">${formatPrice(item.price)}</div>
                        </div>
                    </div>
                    <div class="shop-item-controls">
                        <div class="shop-qty-box">
                            <button type="button" class="shop-qty-btn js-qty-minus" aria-label="Зменшити кількість">−</button>
                            <span class="shop-qty-val">${item.qty || 1}</span>
                            <button type="button" class="shop-qty-btn js-qty-plus" aria-label="Збільшити кількість">+</button>
                        </div>
                        <button type="button" class="shop-btn-remove js-cart-remove">Видалити</button>
                    </div>
                </div>
            `).join('')}
            <div class="shop-summary-box">
                <div>
                    <span class="shop-total-label">Разом до сплати:</span>
                    <span class="shop-total-sum">${formatPrice(totalSum)}</span>
                </div>
                <button type="button" class="btn-action" id="js-open-checkout">Оформити замовлення</button>
            </div>
            <div class="shop-checkout-box" id="js-checkout-panel" style="display:none;">
                <h2 class="shop-checkout-title">Дані для замовлення</h2>
                <div class="shop-form-grid">
                    <input type="text" class="shop-input" id="js-order-name" placeholder="Ваше ім'я *">
                    <input type="tel" class="shop-input" id="js-order-phone" placeholder="Телефон (наприклад, 097 000 00 00) *">
                </div>
                <select class="shop-select" id="js-order-delivery">
                    <option value="nova_poshta">Нова Пошта</option>
                    <option value="ukrposhta">Укрпошта</option>
                    <option value="meest">Meest Пошта</option>
                    <option value="other">Інший спосіб</option>
                </select>
                <div class="shop-delivery-fields" id="js-delivery-fields"></div>
                <textarea class="shop-textarea" id="js-order-comment" placeholder="Колір, розмір або інші побажання..."></textarea>
                <p class="shop-error-text" id="js-order-error" style="display:none;"></p>
                <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
                    <button type="button" class="btn-action" id="js-submit-order">Підтвердити замовлення</button>
                    <a href="delivery.html" class="shop-btn-secondary" style="text-decoration:none;">Умови оплати та доставки</a>
                </div>
            </div>
        `;

        listContainer.querySelectorAll('.shop-item-card').forEach((row) => {
            const id = row.getAttribute('data-id');
            const minusBtn = row.querySelector('.js-qty-minus');
            const plusBtn = row.querySelector('.js-qty-plus');
            const removeBtn = row.querySelector('.js-cart-remove');

            if (minusBtn) minusBtn.addEventListener('click', () => changeCartQty(id, -1));
            if (plusBtn) plusBtn.addEventListener('click', () => changeCartQty(id, +1));
            if (removeBtn) removeBtn.addEventListener('click', () => removeFromCart(id));
        });

        const openBtn = document.getElementById('js-open-checkout');
        const panel = document.getElementById('js-checkout-panel');
        const deliverySelect = document.getElementById('js-order-delivery');
        const deliveryFields = document.getElementById('js-delivery-fields');
        const submitBtn = document.getElementById('js-submit-order');
        const errorEl = document.getElementById('js-order-error');

        renderDeliveryFields(deliveryFields, deliverySelect ? deliverySelect.value : 'nova_poshta');

        if (deliverySelect) {
            deliverySelect.addEventListener('change', () => {
                renderDeliveryFields(deliveryFields, deliverySelect.value);
            });
        }

        if (openBtn && panel) {
            openBtn.addEventListener('click', () => {
                panel.style.display = panel.style.display === 'none' ? 'flex' : 'none';
                if (panel.style.display === 'flex') {
                    panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
            });
        }

        if (submitBtn) {
            submitBtn.addEventListener('click', async () => {
                const nameVal = (document.getElementById('js-order-name')?.value || '').trim();
                const phoneVal = (document.getElementById('js-order-phone')?.value || '').trim();
                const deliveryType = deliverySelect ? deliverySelect.value : 'nova_poshta';
                const commentVal = (document.getElementById('js-order-comment')?.value || '').trim();

                if (!nameVal || !phoneVal) {
                    if (errorEl) {
                        errorEl.textContent = "Будь ласка, заповніть ім'я та телефон.";
                        errorEl.style.display = 'block';
                    }
                    return;
                }

                let deliveryLabel = 'Нова Пошта';
                let deliveryDetails = '';

                if (deliveryType === 'nova_poshta') {
                    const city = (document.getElementById('js-del-city')?.value || '').trim();
                    const branch = (document.getElementById('js-del-branch')?.value || '').trim();
                    if (!city || !branch) {
                        if (errorEl) {
                            errorEl.textContent = 'Будь ласка, вкажіть місто та номер відділення Нової Пошти.';
                            errorEl.style.display = 'block';
                        }
                        return;
                    }
                    deliveryLabel = 'Нова Пошта';
                    deliveryDetails = `📍 Місто: ${city}\n📦 Відділення / поштомат: ${branch}`;
                } else if (deliveryType === 'ukrposhta') {
                    const index = (document.getElementById('js-del-index')?.value || '').trim();
                    const city = (document.getElementById('js-del-city')?.value || '').trim();
                    const address = (document.getElementById('js-del-address')?.value || '').trim();
                    if (!index || !city || !address) {
                        if (errorEl) {
                            errorEl.textContent = 'Будь ласка, вкажіть індекс, місто та адресу для Укрпошти.';
                            errorEl.style.display = 'block';
                        }
                        return;
                    }
                    deliveryLabel = 'Укрпошта';
                    deliveryDetails = `📮 Індекс: ${index}\n📍 Місто: ${city}\n🏠 Адреса: ${address}`;
                } else if (deliveryType === 'meest') {
                    const city = (document.getElementById('js-del-city')?.value || '').trim();
                    const branch = (document.getElementById('js-del-branch')?.value || '').trim();
                    if (!city || !branch) {
                        if (errorEl) {
                            errorEl.textContent = 'Будь ласка, вкажіть місто та номер відділення Meest Пошти.';
                            errorEl.style.display = 'block';
                        }
                        return;
                    }
                    deliveryLabel = 'Meest Пошта';
                    deliveryDetails = `📍 Місто: ${city}\n📦 Відділення Meest: ${branch}`;
                } else {
                    const other = (document.getElementById('js-del-other')?.value || '').trim();
                    if (!other) {
                        if (errorEl) {
                            errorEl.textContent = 'Будь ласка, опишіть бажаний спосіб доставки.';
                            errorEl.style.display = 'block';
                        }
                        return;
                    }
                    deliveryLabel = 'Інший спосіб';
                    deliveryDetails = `📝 Деталі: ${other}`;
                }

                if (errorEl) errorEl.style.display = 'none';
                submitBtn.disabled = true;
                const prevText = submitBtn.textContent;
                submitBtn.textContent = 'Відправляємо...';

                const orderText = buildTelegramOrderText(cart, totalSum, {
                    name: nameVal,
                    phone: phoneVal,
                    deliveryLabel: deliveryLabel,
                    deliveryDetails: deliveryDetails,
                    comment: commentVal
                });

                try {
                    await sendOrderToTelegram(orderText, cart);
                    saveList(CART_KEY, []);
                    updateHeaderBadges();
                    showOrderSuccessMessage(main, emptyCard);
                } catch (err) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = prevText;
                    if (errorEl) {
                        errorEl.textContent = 'Не вдалося відправити замовлення. Перевірте інтернет або напишіть нам у Telegram.';
                        errorEl.style.display = 'block';
                    }
                }
            });
        }
    }

    document.addEventListener('DOMContentLoaded', function () {
        ensureShopStyles();
        bindCatalogEvents();
        updateHeaderBadges();
        syncCardButtons();
        renderFavoritesPage();
        renderCartPage();
    });
})();