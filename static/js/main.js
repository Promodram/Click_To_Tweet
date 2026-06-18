// ==========================================================================
// Application State
// ==========================================================================
let allReleases = [];
let activeFilter = 'all';
let searchQuery = '';
let lastRefreshedTime = null;
let currentSource = 'platform'; // 'platform' or 'models'

// ==========================================================================
// DOM Elements
// ==========================================================================
const DOM = {
    refreshBtn: document.getElementById('refreshBtn'),
    refreshIcon: document.getElementById('refreshIcon'),
    statusIndicator: document.getElementById('statusIndicator'),
    statusText: document.getElementById('statusText'),
    
    // Header swapping elements
    logoSubtitle: document.getElementById('logoSubtitle'),
    introHeading: document.getElementById('introHeading'),
    introSubheading: document.getElementById('introSubheading'),
    tabToggleBtns: document.querySelectorAll('.tab-toggle-btn'),
    
    // Stats elements
    totalCount: document.getElementById('totalCount'),
    featureCount: document.getElementById('featureCount'),
    issueCount: document.getElementById('issueCount'),
    lastUpdatedTime: document.getElementById('lastUpdatedTime'),
    
    // Search & Filter
    searchInput: document.getElementById('searchInput'),
    clearSearchBtn: document.getElementById('clearSearchBtn'),
    filterTags: document.querySelectorAll('.filter-tag'),
    resetFiltersBtn: document.getElementById('resetFiltersBtn'),
    
    // Feed sections
    skeletonLoader: document.getElementById('skeletonLoader'),
    releasesGrid: document.getElementById('releasesGrid'),
    emptyState: document.getElementById('emptyState'),
    errorState: document.getElementById('errorState'),
    retryBtn: document.getElementById('retryBtn'),
    
    // Modal elements
    tweetModal: document.getElementById('tweetModal'),
    modalTitle: document.getElementById('modalTitle'),
    tweetContent: document.getElementById('tweetContent'),
    charCount: document.getElementById('charCount'),
    charCounter: document.getElementById('charCounter'),
    tweetPreviewText: document.getElementById('tweetPreviewText'),
    closeModalBtn: document.getElementById('closeModalBtn'),
    cancelTweetBtn: document.getElementById('cancelTweetBtn'),
    postTweetBtn: document.getElementById('postTweetBtn'),
    
    // Toast
    toastContainer: document.getElementById('toastContainer')
};

// ==========================================================================
// Initialization & Event Listeners
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    // Initial fetch
    fetchReleases();
    
    // Tab toggle click handlers
    DOM.tabToggleBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            DOM.tabToggleBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentSource = btn.getAttribute('data-source');
            updateHeaderBranding();
            resetFilters();
            fetchReleases();
        });
    });
    
    // Refresh handlers
    DOM.refreshBtn.addEventListener('click', fetchReleases);
    DOM.retryBtn.addEventListener('click', fetchReleases);
    
    // Search input handlers
    DOM.searchInput.addEventListener('input', handleSearch);
    DOM.clearSearchBtn.addEventListener('click', clearSearch);
    
    // Filter tag click handlers
    DOM.filterTags.forEach(tag => {
        tag.addEventListener('click', () => {
            DOM.filterTags.forEach(t => t.classList.remove('active'));
            tag.classList.add('active');
            activeFilter = tag.getAttribute('data-type');
            renderReleases();
        });
    });
    
    DOM.resetFiltersBtn.addEventListener('click', resetFilters);
    
    // Modal event handlers
    DOM.closeModalBtn.addEventListener('click', closeTweetModal);
    DOM.cancelTweetBtn.addEventListener('click', closeTweetModal);
    DOM.tweetContent.addEventListener('input', updateTweetPreview);
    DOM.postTweetBtn.addEventListener('click', executeTweet);
    
    // Close modal on click outside modal content
    DOM.tweetModal.addEventListener('click', (e) => {
        if (e.target === DOM.tweetModal) {
            closeTweetModal();
        }
    });
    
    // Keypress esc to close modal
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && DOM.tweetModal.classList.contains('active')) {
            closeTweetModal();
        }
    });
});

// ==========================================================================
// Dynamic Header branding
// ==========================================================================
function updateHeaderBranding() {
    if (currentSource === 'models') {
        DOM.logoSubtitle.textContent = 'Model releases';
        DOM.introHeading.textContent = 'Explore updates on Claude Models';
        DOM.introSubheading.textContent = "Track Anthropic's core model releases, updates, deprecation dates, and comparing guidelines directly from the official Release Notes feed.";
    } else {
        DOM.logoSubtitle.textContent = 'Console & API updates';
        DOM.introHeading.textContent = 'Stay current with the Claude Developer Platform';
        DOM.introSubheading.textContent = 'Track live updates, model releases, and API console revisions directly from the official Anthropic Release Notes feed. Select any item to share it on Twitter instantly.';
    }
}

// ==========================================================================
// Core Fetch & Parse Function
// ==========================================================================
async function fetchReleases() {
    // 1. Enter Loading State
    setLoadingState(true);
    
    try {
        const response = await fetch(`/api/releases?source=${currentSource}`);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const resData = await response.json();
        
        if (resData.status === 'success') {
            allReleases = resData.data;
            lastRefreshedTime = new Date();
            
            // Update UI components
            updateStats(allReleases, resData.is_fallback);
            renderReleases();
            
            showToast('Changelog successfully updated!', 'success');
        } else {
            throw new Error('Failed to retrieve releases successfully from response');
        }
        
    } catch (error) {
        console.error('Error fetching release notes:', error);
        setLoadingState(false);
        
        if (allReleases.length === 0) {
            // Display full error screen if we have no loaded data
            DOM.skeletonLoader.style.display = 'none';
            DOM.releasesGrid.style.display = 'none';
            DOM.emptyState.style.display = 'none';
            DOM.errorState.style.display = 'block';
        } else {
            // Just show warning toast if we have previously cached items
            showToast('Unable to fetch latest updates. Displaying cached data.', 'error');
        }
    }
}

// Helper to switch view states
function setLoadingState(isLoading) {
    if (isLoading) {
        DOM.refreshBtn.classList.add('spinning');
        DOM.refreshIcon.classList.add('fa-spin');
        DOM.refreshBtn.disabled = true;
        
        DOM.skeletonLoader.style.display = 'block';
        DOM.releasesGrid.style.display = 'none';
        DOM.emptyState.style.display = 'none';
        DOM.errorState.style.display = 'none';
        
        DOM.statusText.textContent = 'Refreshing updates...';
        DOM.statusIndicator.querySelector('.status-dot').className = 'status-dot yellow';
    } else {
        DOM.refreshBtn.classList.remove('spinning');
        DOM.refreshIcon.classList.remove('fa-spin');
        DOM.refreshBtn.disabled = false;
        DOM.skeletonLoader.style.display = 'none';
    }
}

// ==========================================================================
// Stats Calculation & Display
// ==========================================================================
function updateStats(data, isFallback) {
    // Calculate stats
    const total = data.length;
    const features = data.filter(item => item.type.toLowerCase() === 'feature').length;
    const issues = data.filter(item => item.type.toLowerCase() === 'issue').length;
    
    // Render text values
    DOM.totalCount.textContent = total;
    DOM.featureCount.textContent = features;
    DOM.issueCount.textContent = issues;
    
    // Formatted Time
    const timeOptions = { hour: '2-digit', minute: '2-digit', second: '2-digit' };
    DOM.lastUpdatedTime.textContent = lastRefreshedTime.toLocaleTimeString([], timeOptions);
    
    // Status indicator
    if (isFallback) {
        DOM.statusText.textContent = 'Server Offline (Cached Data)';
        DOM.statusIndicator.querySelector('.status-dot').className = 'status-dot red';
    } else {
        DOM.statusText.textContent = 'Live Feed Connected';
        DOM.statusIndicator.querySelector('.status-dot').className = 'status-dot green';
    }
}

// ==========================================================================
// Search & Filter Operations
// ==========================================================================
function handleSearch(e) {
    searchQuery = e.target.value.toLowerCase().trim();
    
    // Show or hide clear button
    if (searchQuery.length > 0) {
        DOM.clearSearchBtn.style.display = 'block';
    } else {
        DOM.clearSearchBtn.style.display = 'none';
    }
    
    renderReleases();
}

function clearSearch() {
    DOM.searchInput.value = '';
    searchQuery = '';
    DOM.clearSearchBtn.style.display = 'none';
    renderReleases();
}

function resetFilters() {
    clearSearch();
    activeFilter = 'all';
    DOM.filterTags.forEach(tag => {
        if (tag.getAttribute('data-type') === 'all') {
            tag.classList.add('active');
        } else {
            tag.classList.remove('active');
        }
    });
    renderReleases();
}

// ==========================================================================
// Content Rendering
// ==========================================================================
function renderReleases() {
    setLoadingState(false);
    
    // Filter data
    const filtered = allReleases.filter(item => {
        // Filter by tag type
        const matchesType = activeFilter === 'all' || item.type.toLowerCase() === activeFilter.toLowerCase();
        
        // Filter by keyword query
        const matchesSearch = searchQuery === '' || 
            item.date.toLowerCase().includes(searchQuery) ||
            item.title.toLowerCase().includes(searchQuery) ||
            item.type.toLowerCase().includes(searchQuery) ||
            item.body_text.toLowerCase().includes(searchQuery);
            
        return matchesType && matchesSearch;
    });
    
    // Check if empty
    if (filtered.length === 0) {
        DOM.releasesGrid.style.display = 'none';
        DOM.emptyState.style.display = 'block';
        return;
    }
    
    DOM.emptyState.style.display = 'none';
    DOM.releasesGrid.innerHTML = '';
    
    // Generate card templates
    filtered.forEach(item => {
        const card = createReleaseCard(item);
        DOM.releasesGrid.appendChild(card);
    });
    
    DOM.releasesGrid.style.display = 'flex';
}

function createReleaseCard(item) {
    const card = document.createElement('article');
    
    // Set card attributes & classes
    card.className = `release-card type-${item.type.toLowerCase()}`;
    card.setAttribute('data-id', item.id);
    
    // Determine standard/other classes
    let typeClass = 'other';
    const typeLower = item.type.toLowerCase();
    if (['feature', 'announcement', 'issue', 'deprecation'].includes(typeLower)) {
        typeClass = typeLower;
    }
    
    card.innerHTML = `
        <div class="card-header">
            <div class="card-meta">
                <span class="card-date"><i class="fa-solid fa-calendar-day"></i> ${item.date}</span>
                <span class="type-badge ${typeClass}">${item.type}</span>
            </div>
            <div class="card-actions">
                <button class="btn-icon-only tweet-btn" title="Tweet this update">
                    <i class="fa-brands fa-x-twitter"></i>
                </button>
            </div>
        </div>
        <h2 class="card-title">${item.title}</h2>
        <div class="card-content">
            ${item.body_html}
        </div>
        <div class="card-footer">
            <a href="${item.link}" target="_blank" rel="noopener noreferrer" class="source-link">
                <span>View Official Release Post</span> <i class="fa-solid fa-arrow-up-right-from-square"></i>
            </a>
            <button class="btn-tweet-inline">
                <i class="fa-brands fa-x-twitter"></i>
                <span>Tweet</span>
            </button>
        </div>
    `;
    
    // Event listeners for Twitter triggers
    const triggerModal = () => openTweetModal(item);
    card.querySelector('.tweet-btn').addEventListener('click', triggerModal);
    card.querySelector('.btn-tweet-inline').addEventListener('click', triggerModal);
    
    // Ensure all anchor links inside the card open in a new tab for quality of life
    card.querySelectorAll('.card-content a').forEach(link => {
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
    });
    
    return card;
}

// ==========================================================================
// Tweet Composition & Modal Control
// ==========================================================================
function openTweetModal(item) {
    DOM.modalTitle.textContent = `Draft Tweet: ${item.type}`;
    
    // Formatting a funky, highly readable pre-fill template based on type & source
    let header = '';
    let hashtags = '';
    let titleEmoji = '✨';
    let bodyEmoji = '💡';
    
    if (currentSource === 'models') {
        hashtags = `\n🤖 #Claude #AI #Anthropic`;
        if (item.type === 'Feature') {
            header = '🚀 CLAUDE MODEL RELEASE! 🚀';
            titleEmoji = '✨';
        } else if (item.type === 'Announcement') {
            header = '📢 CLAUDE MODEL ANNOUNCEMENT! 📢';
            titleEmoji = '⚡';
        } else if (item.type === 'Issue') {
            header = '🛠️ CLAUDE MODEL UPDATE! 🛠️';
            titleEmoji = '🔧';
        } else if (item.type === 'Deprecation') {
            header = '⚠️ CLAUDE MODEL DEPRECATION! ⚠️';
            titleEmoji = '🛑';
        } else {
            header = '⚡ CLAUDE MODEL UPDATE! ⚡';
        }
    } else {
        hashtags = `\n🤖 #ClaudeAPI #Anthropic #DevTools`;
        if (item.type === 'Feature') {
            header = '🚀 CLAUDE NEW FEATURE DROP! 🚀';
            titleEmoji = '✨';
        } else if (item.type === 'Announcement') {
            header = '📢 CLAUDE PLATFORM ANNOUNCEMENT! 📢';
            titleEmoji = '⚡';
        } else if (item.type === 'Issue') {
            header = '🛠️ CLAUDE FIX & UPDATE ALERT! 🛠️';
            titleEmoji = '🔧';
        } else if (item.type === 'Deprecation') {
            header = '⚠️ CLAUDE DEPRECATION NOTICE! ⚠️';
            titleEmoji = '🛑';
        } else {
            header = '⚡ CLAUDE PLATFORM UPDATE! ⚡';
        }
    }
    
    // Truncate title if it is excessively long to leave room for the body
    let cleanTitle = item.title;
    if (cleanTitle.length > 70) {
        cleanTitle = cleanTitle.substring(0, 67).trim() + '...';
    }
    
    const prefix = `${header}\n${titleEmoji} ${cleanTitle}\n\n${bodyEmoji} `;
    const linkSection = `\n\n🔗 Detail: ${item.link}`;
    
    // Calculate maximum space left for description body (280 characters limit)
    const fixedLength = prefix.length + linkSection.length + hashtags.length;
    const maxBodyLength = 280 - fixedLength - 5; // offset for safety
    
    // Truncate description text
    let truncatedBody = item.body_text;
    if (truncatedBody.length > maxBodyLength) {
        if (maxBodyLength > 10) {
            truncatedBody = truncatedBody.substring(0, maxBodyLength).trim() + '...';
        } else {
            truncatedBody = ''; // Skip body if no room
        }
    }
    
    // Assemble final draft
    const fullDraft = `${prefix}${truncatedBody}${linkSection}${hashtags}`;
    
    DOM.tweetContent.value = fullDraft;
    
    // Trigger modal presentation
    DOM.tweetModal.classList.add('active');
    updateTweetPreview();
}

function closeTweetModal() {
    DOM.tweetModal.classList.remove('active');
}

function updateTweetPreview() {
    const text = DOM.tweetContent.value;
    const count = text.length;
    
    // Update numeric count UI
    DOM.charCount.textContent = count;
    DOM.tweetPreviewText.textContent = text;
    
    // Style validation colors
    DOM.charCounter.className = 'char-counter';
    if (count > 250 && count <= 280) {
        DOM.charCounter.classList.add('warning');
        DOM.postTweetBtn.disabled = false;
    } else if (count > 280) {
        DOM.charCounter.classList.add('danger');
        DOM.postTweetBtn.disabled = true;
    } else {
        DOM.postTweetBtn.disabled = false;
    }
}

function executeTweet() {
    const tweetText = DOM.tweetContent.value;
    
    if (tweetText.length > 280) {
        showToast('Tweet content exceeds the 280-character limit!', 'error');
        return;
    }
    
    // Format official twitter web intent URL query parameter
    const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
    
    // Open intent in new tab
    window.open(tweetUrl, '_blank', 'noopener,noreferrer');
    
    // UI Cleanup
    closeTweetModal();
    showToast('Redirected to Twitter to publish your tweet!', 'success');
}

// ==========================================================================
// Custom Toast Notification System
// ==========================================================================
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    const icon = type === 'success' 
        ? '<i class="fa-solid fa-circle-check"></i>' 
        : '<i class="fa-solid fa-triangle-exclamation"></i>';
        
    toast.innerHTML = `
        ${icon}
        <span>${message}</span>
    `;
    
    DOM.toastContainer.appendChild(toast);
    
    // Auto-remove animation
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-20px)';
        setTimeout(() => {
            toast.remove();
        }, 300);
    }, 4000);
}
