// Shortcuts to elements
const noteText = document.getElementById('noteText');
const addBtn = document.getElementById('addBtn');
const notesContainer = document.getElementById('notesContainer');
const pinnedContainer = document.getElementById('pinnedNotes');
const charCount = document.getElementById('charCount');
const autosaveNote = document.getElementById('autosaveNote');
const searchBar = document.getElementById('searchBar');
const filterTag = document.getElementById('filterTag');
const exportPdfBtn = document.getElementById('exportPdfBtn');
const themeBtn = document.getElementById('themeBtn');

// Modal elements
const modalBackdrop = document.getElementById('modalBackdrop');
const modalText = document.getElementById('modalText');
const modalTag = document.getElementById('modalTag');
const saveEdit = document.getElementById('saveEdit');
const cancelEdit = document.getElementById('cancelEdit');
const confirmBackdrop = document.getElementById('confirmBackdrop');
const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
const toast = document.getElementById('toast');

let editIndex = null;
let deleteIndex = null;
let autosaveTimer = null;

// Utils
function loadNotesFromStorage(){ return JSON.parse(localStorage.getItem('notes')||'[]'); }
function saveNotesToStorage(notes){ localStorage.setItem('notes', JSON.stringify(notes)); }
function showToast(msg, duration=2200){ toast.textContent = msg; toast.classList.remove('hidden'); setTimeout(()=>toast.classList.add('hidden'), duration); }

// Theme toggle (persist)
(function initTheme(){
  const theme = localStorage.getItem('sn_theme') || 'dark';
  if(theme === 'light') document.documentElement.style.setProperty('--bg-dark','#f6fff9');
  else document.documentElement.style.setProperty('--bg-dark','#07110f');
})();
themeBtn.addEventListener('click', ()=>{
  const current = localStorage.getItem('sn_theme') || 'dark';
  const next = current==='dark' ? 'light' : 'dark';
  localStorage.setItem('sn_theme', next);
  if(next==='light'){
    document.documentElement.style.setProperty('--bg-dark','#f6fff9');
    document.documentElement.style.setProperty('--panel','#ffffff10');
    document.documentElement.style.setProperty('--muted','#2b6e5b');
  } else {
    document.documentElement.style.setProperty('--bg-dark','#07110f');
    document.documentElement.style.setProperty('--panel','#0f1a16');
    document.documentElement.style.setProperty('--muted','#9fcfb8');
  }
  showToast('Theme updated');
});

// Autosave draft (debounced)
noteText.addEventListener('input', ()=>{
  charCount.textContent = `${noteText.value.length} / 500`;
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(()=>{
    localStorage.setItem('sn_draft', noteText.value);
    autosaveNote.textContent = `Draft autosaved • ${new Date().toLocaleTimeString()}`;
    autosaveNote.style.opacity = 1;
    setTimeout(()=> autosaveNote.style.opacity = 0.85, 1200);
  }, 1200);
});

// Restore draft
(function restoreDraft(){
  const draft = localStorage.getItem('sn_draft');
  if(draft) noteText.value = draft, charCount.textContent = `${draft.length} / 500`;
})();

// Add note
addBtn.addEventListener('click', ()=>{
  const text = noteText.value.trim();
  const tag = document.getElementById('colorTag').value;
  if(!text) return showToast('Write something before adding',1800);
  const notes = loadNotesFromStorage();
  notes.push({ text, tag, pinned:false, created: Date.now() });
  saveNotesToStorage(notes);
  noteText.value = '';
  document.getElementById('charCount').textContent = '0 / 500';
  localStorage.removeItem('sn_draft');
  showToast('Note added');
  renderNotes();
});

// Render notes
function renderNotes(){
  const notes = loadNotesFromStorage();
  pinnedContainer.innerHTML = '';
  notesContainer.innerHTML = '';
  // apply filter & search
  const q = searchBar.value.trim().toLowerCase();
  const tagFilter = filterTag.value;

  notes.forEach((note, idx)=>{
    if(tagFilter!=='all' && note.tag !== tagFilter) return;
    if(q && !note.text.toLowerCase().includes(q)) return;

    const card = document.createElement('div');
    card.className = `note-card ${note.tag}`;
    card.innerHTML = `
      <p>${escapeHtml(note.text)}</p>
      <div class="card-meta">
        <small style="color:var(--muted)">${new Date(note.created).toLocaleString()}</small>
        <div class="btns-inline">
          <button class="pin" onclick="togglePin(${idx})">${note.pinned? 'Unpin' : 'Pin'}</button>
          <button class="pin" onclick="openEdit(${idx})">Edit</button>
          <button class="pin" onclick="openDelete(${idx})">Delete</button>
        </div>
      </div>
    `;
    if(note.pinned) pinnedContainer.appendChild(card); else notesContainer.appendChild(card);
  });
}
renderNotes();

// toggle pin
window.togglePin = function(i){
  const notes = loadNotesFromStorage();
  notes[i].pinned = !notes[i].pinned;
  saveNotesToStorage(notes);
  showToast(notes[i].pinned ? 'Pinned' : 'Unpinned');
  renderNotes();
};

// open edit modal
window.openEdit = function(i){
  editIndex = i;
  const notes = loadNotesFromStorage();
  modalText.value = notes[i].text;
  modalTag.value = notes[i].tag;
  modalBackdrop.classList.remove('hidden');
  modalBackdrop.querySelector('.modal').classList.add('fade-in');
};

// save edit
saveEdit.addEventListener('click', ()=>{
  const notes = loadNotesFromStorage();
  notes[editIndex].text = modalText.value.trim();
  notes[editIndex].tag = modalTag.value;
  saveNotesToStorage(notes);
  modalBackdrop.classList.add('hidden');
  showToast('Note updated');
  renderNotes();
});
cancelEdit.addEventListener('click', ()=> modalBackdrop.classList.add('hidden'));

// delete flow
window.openDelete = function(i){
  deleteIndex = i;
  confirmBackdrop.classList.remove('hidden');
};
confirmDeleteBtn.addEventListener('click', ()=>{
  const notes = loadNotesFromStorage();
  const removed = notes.splice(deleteIndex,1);
  saveNotesToStorage(notes);
  confirmBackdrop.classList.add('hidden');
  showToast('Note deleted');
  renderNotes();
});
cancelDeleteBtn.addEventListener('click', ()=> confirmBackdrop.classList.add('hidden'));

// search & filter
searchBar.addEventListener('input', renderNotes);
filterTag.addEventListener('change', renderNotes);

// export PDF (uses jsPDF)
exportPdfBtn.addEventListener('click', async ()=>{
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  const notes = loadNotesFromStorage();
  if(notes.length === 0){ showToast('No notes to export'); return; }

  doc.setFontSize(16);
  doc.text('Smart Notes Pro — Export', 14, 20);
  doc.setFontSize(11);
  let y = 30;
  notes.forEach((n, i)=>{
    const date = new Date(n.created).toLocaleString();
    const header = `${i+1}. [${n.tag.toUpperCase()}] ${date}`;
    doc.text(header, 14, y); y += 6;

    const lines = doc.splitTextToSize(n.text, 180);
    doc.text(lines, 14, y); y += lines.length * 6 + 8;
    if(y > 270){ doc.addPage(); y = 20; }
  });

  doc.save('SmartNotes_export.pdf');
  showToast('Exported to PDF');
});

// clear draft quick
document.getElementById('clearDraft').addEventListener('click', ()=>{
  localStorage.removeItem('sn_draft');
  noteText.value = '';
  charCount.textContent = '0 / 500';
  showToast('Draft cleared');
});

// toast helper
function showToast(msg,d=1800){ toast.textContent = msg; toast.classList.remove('hidden'); setTimeout(()=>toast.classList.add('hidden'), d); }

// escape to prevent HTML injection when rendering
function escapeHtml(str){
  return str.replace(/[&<>"']/g, function(m){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#39;"})[m]; });
}

// simple modal/backdrop hide on outside click
modalBackdrop.addEventListener('click', (e)=>{ if(e.target === modalBackdrop) modalBackdrop.classList.add('hidden'); });
confirmBackdrop.addEventListener('click', (e)=>{ if(e.target === confirmBackdrop) confirmBackdrop.classList.add('hidden'); });

// initial render already called

