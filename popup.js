// ABOUTME: Popup UI logic for the Luma Event Exporter extension
// ABOUTME: Handles button clicks, displays status messages, and communicates with background.js

document.addEventListener('DOMContentLoaded', function() {
  const exportBtn = document.getElementById('export-btn');
  const exportUniqueBtn = document.getElementById('export-unique-btn');
  const statusDiv = document.getElementById('status');
  const eventInfo = document.getElementById('event-info');
  const eventCount = document.getElementById('event-count');
  const btnText = document.getElementById('btn-text');
  const btnLoader = document.getElementById('btn-loader');
  const btnUniqueText = document.getElementById('btn-unique-text');
  const btnUniqueLoader = document.getElementById('btn-unique-loader');

  // Show status message
  function showStatus(message, type = 'info') {
    statusDiv.textContent = message;
    statusDiv.className = `status ${type}`;
  }

  // Hide status message
  function hideStatus() {
    statusDiv.className = 'status hidden';
  }

  // Set loading state for full export
  function setLoading(isLoading) {
    exportBtn.disabled = isLoading;
    exportUniqueBtn.disabled = isLoading;
    if (isLoading) {
      btnText.textContent = 'Exporting...';
      btnLoader.classList.remove('hidden');
    } else {
      btnText.textContent = 'Export All (Full Details)';
      btnLoader.classList.add('hidden');
    }
  }

  // Set loading state for unique export
  function setUniqueLoading(isLoading) {
    exportBtn.disabled = isLoading;
    exportUniqueBtn.disabled = isLoading;
    if (isLoading) {
      btnUniqueText.textContent = 'Exporting...';
      btnUniqueLoader.classList.remove('hidden');
    } else {
      btnUniqueText.textContent = 'Export Unique Users';
      btnUniqueLoader.classList.add('hidden');
    }
  }

  // Full export button click handler
  exportBtn.addEventListener('click', async function() {
    hideStatus();
    setLoading(true);

    try {
      // Send message to background script to start export
      const response = await chrome.runtime.sendMessage({ action: 'exportEvents' });

      if (response.success) {
        showStatus(`Successfully exported ${response.participantCount} participants from ${response.eventCount} events!`, 'success');
        eventCount.textContent = response.eventCount;
        eventInfo.classList.remove('hidden');
      } else {
        showStatus(`Error: ${response.error}`, 'error');
      }
    } catch (error) {
      showStatus(`Failed to export: ${error.message}`, 'error');
    } finally {
      setLoading(false);
    }
  });

  // Unique users export button click handler
  exportUniqueBtn.addEventListener('click', async function() {
    hideStatus();
    setUniqueLoading(true);

    try {
      // Send message to background script to start unique export
      const response = await chrome.runtime.sendMessage({ action: 'exportUniqueUsers' });

      if (response.success) {
        showStatus(`Successfully exported ${response.uniqueUserCount} unique users from ${response.eventCount} events!`, 'success');
        eventCount.textContent = response.eventCount;
        eventInfo.classList.remove('hidden');
      } else {
        showStatus(`Error: ${response.error}`, 'error');
      }
    } catch (error) {
      showStatus(`Failed to export: ${error.message}`, 'error');
    } finally {
      setUniqueLoading(false);
    }
  });

  // Initial status message
  showStatus('Choose an export format', 'info');
});
