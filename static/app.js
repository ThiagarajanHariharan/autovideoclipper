document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('generate-form');
    const submitBtn = document.getElementById('submit-btn');
    const btnSpinner = document.getElementById('btn-spinner');
    const statusContainer = document.getElementById('status-container');
    const resultsContainer = document.getElementById('results-container');
    const shortsGrid = document.getElementById('shorts-grid');
    const errorContainer = document.getElementById('error-container');
    const errorMessage = document.getElementById('error-message');

    let pollInterval;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const url = document.getElementById('youtube-url').value;
        const numClips = document.getElementById('num-clips').value;
        const mode = document.getElementById('mode').value;

        // Reset UI
        errorContainer.style.display = 'none';
        resultsContainer.style.display = 'none';
        statusContainer.style.display = 'block';
        submitBtn.disabled = true;
        btnSpinner.style.display = 'block';
        shortsGrid.innerHTML = '';

        try {
            const response = await fetch('/api/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url, num_clips: numClips, mode })
            });

            const data = await response.json();
            
            if (!response.ok) {
                throw new Error(data.error || 'Failed to start generation');
            }

            // Start polling status
            pollInterval = setInterval(() => checkStatus(data.task_id), 3000);
            
        } catch (err) {
            showError(err.message);
        }
    });

    async function checkStatus(taskId) {
        try {
            const response = await fetch(`/api/status/${taskId}`);
            const data = await response.json();

            if (data.status === 'completed') {
                clearInterval(pollInterval);
                statusContainer.style.display = 'none';
                renderResults(data.result);
                resetButton();
            } else if (data.status === 'error') {
                clearInterval(pollInterval);
                statusContainer.style.display = 'none';
                showError(data.error);
                resetButton();
            }
        } catch (err) {
            console.error('Polling error:', err);
        }
    }

    function renderResults(result) {
        resultsContainer.style.display = 'block';
        
        if (!result.shorts || result.shorts.length === 0) {
            showError("No shorts were generated. The video might be too short or have no speech.");
            return;
        }

        result.shorts.forEach((short, index) => {
            const delay = index * 0.2;
            
            const card = document.createElement('div');
            card.className = 'short-card';
            card.style.animationDelay = `${delay}s`;
            
            card.innerHTML = `
                <div class="video-container">
                    <video controls preload="metadata" playsinline>
                        <source src="${short.clip_url}" type="video/mp4">
                        Your browser does not support the video tag.
                    </video>
                </div>
                <div class="short-info">
                    <div class="score-badge">🔥 Viral Score: ${short.score || 'N/A'}/100</div>
                    <h3 class="short-title">${short.title || 'Highlight'}</h3>
                    <p class="short-hook">"${short.hook_sentence || '...'}"</p>
                    <p style="font-size: 0.8rem; color: #64748b; margin-top: 0.5rem;">
                        ${short.virality_reason || ''}
                    </p>
                </div>
            `;
            shortsGrid.appendChild(card);
        });
    }

    function showError(msg) {
        errorContainer.style.display = 'block';
        errorMessage.textContent = msg;
        resetButton();
    }

    function resetButton() {
        submitBtn.disabled = false;
        btnSpinner.style.display = 'none';
    }
});
