document.addEventListener('DOMContentLoaded', () => {
  // Force Render Current Tab
  document.getElementById('btn-force-render')?.addEventListener('click', () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const activeTab = tabs[0];
      if (!activeTab?.id) return;

      chrome.tabs.sendMessage(activeTab.id, { action: 'toggle-render' }, (res) => {
        if (chrome.runtime.lastError || !res?.success) {
          // Content script wasn't injected yet, inject programmatically via activeTab + scripting
          if (chrome.scripting) {
            chrome.scripting.executeScript({
              target: { tabId: activeTab.id },
              files: [
                'lib/marked.min.js',
                'lib/purify.min.js',
                'lib/prism.min.js',
                'lib/prism-python.min.js',
                'lib/prism-bash.min.js',
                'lib/prism-json.min.js',
                'lib/katex.min.js',
                'content/content.js'
              ]
            }, () => {
              chrome.scripting.insertCSS({
                target: { tabId: activeTab.id },
                files: ['lib/katex.min.css', 'content/content.css']
              }, () => {
                // Ensure rendered after scripts are loaded
                chrome.tabs.sendMessage(activeTab.id, { action: 'toggle-render' }, () => {
                  window.close();
                });
              });
            });
          } else {
            window.close();
          }
        } else {
          window.close();
        }
      });
    });
  });

  // Open Standalone Studio Viewer
  document.getElementById('btn-open-studio')?.addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('viewer/viewer.html') });
    window.close();
  });

  // Open Local File button
  const fileInput = document.getElementById('popup-file-input');
  document.getElementById('btn-open-file')?.addEventListener('click', () => {
    fileInput?.click();
  });

  fileInput?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const text = evt.target?.result;
        chrome.storage.local.set({ md_studio_buffer: text, md_studio_filename: file.name }, () => {
          chrome.tabs.create({ url: chrome.runtime.getURL('viewer/viewer.html?load=buffer') });
          window.close();
        });
      };
      reader.readAsText(file);
    }
  });

  // Open Extensions management page
  document.getElementById('btn-open-extensions')?.addEventListener('click', () => {
    chrome.tabs.create({ url: 'chrome://extensions/?id=' + chrome.runtime.id });
  });
});
