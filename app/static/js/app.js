(() => {
  const API = {
    list: () => fetch('/tasks').then(handle),
    create: (payload) => fetch('/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then(handle),
    update: (id, payload) => fetch(`/tasks/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then(handle),
    remove: (id) => fetch(`/tasks/${id}`, { method: 'DELETE' }).then(handle),
  };

  async function handle(res) {
    let body = null;
    try { body = await res.json(); } catch (_) { /* no body */ }
    if (!res.ok) {
      const message = (body && body.error) || `Permintaan gagal (${res.status})`;
      throw new Error(message);
    }
    return body;
  }

  const el = {
    form: document.getElementById('taskForm'),
    titleInput: document.getElementById('titleInput'),
    descInput: document.getElementById('descInput'),
    submitBtn: document.getElementById('submitBtn'),
    formError: document.getElementById('formError'),
    list: document.getElementById('taskList'),
    loading: document.getElementById('loadingState'),
    error: document.getElementById('errorState'),
    empty: document.getElementById('emptyState'),
    retryBtn: document.getElementById('retryBtn'),
    refreshBtn: document.getElementById('refreshBtn'),
    tallyOpen: document.getElementById('tallyOpen'),
    tallyDone: document.getElementById('tallyDone'),
    rowTemplate: document.getElementById('taskRowTemplate'),
  };

  function setState(state) {
    el.loading.hidden = state !== 'loading';
    el.error.hidden = state !== 'error';
    el.empty.hidden = state !== 'empty';
    el.list.hidden = state !== 'ready';
  }

  function formatMeta(task) {
    if (!task.created_at) return '';
    const d = new Date(task.created_at);
    if (Number.isNaN(d.getTime())) return `#${task.id}`;
    const stamp = d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
    return `#${task.id} · dibuat ${stamp}`;
  }

  function updateTally(tasks) {
    const done = tasks.filter(t => t.completed).length;
    el.tallyDone.textContent = done;
    el.tallyOpen.textContent = tasks.length - done;
  }

  function renderTasks(tasks) {
    el.list.innerHTML = '';
    tasks.forEach(task => el.list.appendChild(buildRow(task)));
    updateTally(tasks);
    setState(tasks.length ? 'ready' : 'empty');
  }

  function buildRow(task) {
    const node = el.rowTemplate.content.firstElementChild.cloneNode(true);
    node.dataset.id = task.id;
    if (task.completed) node.classList.add('done');

    const check = node.querySelector('.check');
    const titleInput = node.querySelector('.task-title-input');
    const descInput = node.querySelector('.task-desc-input');
    const meta = node.querySelector('.task-meta');
    const saveBtn = node.querySelector('.save-btn');
    const deleteBtn = node.querySelector('.delete-btn');

    titleInput.value = task.title;
    descInput.value = task.description || '';
    meta.textContent = formatMeta(task);

    const original = { title: task.title, description: task.description || '' };

    function syncSaveVisibility() {
      const changed = titleInput.value.trim() !== original.title
        || descInput.value !== original.description;
      saveBtn.hidden = !changed;
    }
    titleInput.addEventListener('input', syncSaveVisibility);
    descInput.addEventListener('input', syncSaveVisibility);

    check.addEventListener('click', async () => {
      const next = !node.classList.contains('done');
      node.classList.toggle('done', next);
      try {
        await API.update(task.id, { completed: next });
        task.completed = next;
        const tasks = getCurrentTasks();
        updateTally(tasks);
      } catch (e) {
        node.classList.toggle('done', !next); // revert
        alert(e.message);
      }
    });

    saveBtn.addEventListener('click', async () => {
      const title = titleInput.value.trim();
      if (!title) {
        alert('Judul tidak boleh kosong.');
        titleInput.value = original.title;
        syncSaveVisibility();
        return;
      }
      saveBtn.disabled = true;
      try {
        const updated = await API.update(task.id, {
          title,
          description: descInput.value || null,
        });
        original.title = updated.title;
        original.description = updated.description || '';
        meta.textContent = formatMeta(updated);
        saveBtn.hidden = true;
      } catch (e) {
        alert(e.message);
      } finally {
        saveBtn.disabled = false;
      }
    });

    deleteBtn.addEventListener('click', async () => {
      if (!confirm(`Hapus tugas "${task.title}"?`)) return;
      deleteBtn.disabled = true;
      try {
        await API.remove(task.id);
        node.remove();
        const tasks = getCurrentTasks();
        updateTally(tasks);
        if (!tasks.length) setState('empty');
      } catch (e) {
        alert(e.message);
        deleteBtn.disabled = false;
      }
    });

    return node;
  }

  function getCurrentTasks() {
    return [...el.list.querySelectorAll('.task-row')].map(row => ({
      completed: row.classList.contains('done'),
    }));
  }

  async function load() {
    setState('loading');
    try {
      const tasks = await API.list();
      renderTasks(tasks);
    } catch (e) {
      setState('error');
    }
  }

  el.form.addEventListener('submit', async (evt) => {
    evt.preventDefault();
    el.formError.textContent = '';
    const title = el.titleInput.value.trim();
    if (!title) {
      el.formError.textContent = "Judul tugas wajib diisi.";
      return;
    }
    el.submitBtn.disabled = true;
    try {
      await API.create({
        title,
        description: el.descInput.value.trim() || null,
      });
      el.titleInput.value = '';
      el.descInput.value = '';
      await load();
      el.titleInput.focus();
    } catch (e) {
      el.formError.textContent = e.message;
    } finally {
      el.submitBtn.disabled = false;
    }
  });

  el.retryBtn.addEventListener('click', load);
  el.refreshBtn.addEventListener('click', load);

  load();
})();
