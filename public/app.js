
const API_URL = '/api/assets';

const assetsContainer = document.getElementById('assets-container');
const assetCount = document.getElementById('asset-count');
const totalInvestment = document.getElementById('total-investment');

const assetForm = document.getElementById('asset-form');
const symbolFilter = document.getElementById('symbol-filter');
const filterButton = document.getElementById('filter-button');
const resetButton = document.getElementById('reset-button');
const message = document.getElementById('message');

async function loadAssets(symbol = '') {
    try {
        assetsContainer.textContent = 'Loading assets...';

        const url = symbol
            ? `${API_URL}?symbol=${encodeURIComponent(symbol)}`
            : API_URL;

        const response = await fetch(url);

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Failed to load assets');
        }

        displayAssets(data);

    } catch (error) {
        assetsContainer.textContent = error.message;
    }
}

function displayAssets(assets) {
    assetsContainer.innerHTML = '';

    assetCount.textContent = assets.length;

    const total = assets.reduce(
        (sum, asset) => sum + asset.amount * asset.buyPrice,
        0
    );

    totalInvestment.textContent = total.toFixed(2);

    if (assets.length === 0) {
        assetsContainer.textContent = 'No assets found.';
        return;
    }

    assets.forEach(asset => {
        const card = document.createElement('div');
        card.className = 'asset-card';

        card.innerHTML = `
            <h3>${escapeHTML(asset.name)} (${escapeHTML(asset.symbol)})</h3>
            <p>Amount: ${Number(asset.amount).toLocaleString()}</p>
            <p>Buy Price: $${Number(asset.buyPrice).toLocaleString()}</p>
            <p>Investment: $${(asset.amount * asset.buyPrice).toFixed(2)}</p>
            <p>Buy Date: ${escapeHTML(asset.buyDate)}</p>
        `;

        assetsContainer.appendChild(card);
    });
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[character]);
}

filterButton.addEventListener('click', () => {
    const symbol = symbolFilter.value.trim().toUpperCase();
    loadAssets(symbol);
});

resetButton.addEventListener('click', () => {
    symbolFilter.value = '';
    loadAssets();
});

assetForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const newAsset = {
        symbol: document.getElementById('symbol').value.trim().toUpperCase(),
        name: document.getElementById('name').value.trim(),
        amount: Number(document.getElementById('amount').value),
        buyPrice: Number(document.getElementById('buyPrice').value),
        buyDate: document.getElementById('buyDate').value
    };

    try {
        message.textContent = 'Adding asset...';

        const response = await fetch(API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(newAsset)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || 'Failed to add asset');
        }

        message.textContent = 'Asset added successfully!';
        assetForm.reset();

        await loadAssets();

    } catch (error) {
        message.textContent = error.message;
    }
});

loadAssets();
