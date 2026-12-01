import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { isSupabaseConfigured, supabase } from './supabaseClient'

const CATEGORIES = ['Elektronik', 'Identitas', 'Aksesori', 'Tas & Dompet', 'Kunci', 'Pakaian', 'Lainnya']
const demoItems = [
  { id: 'demo-1', report_type: 'found', title: 'Tumbler warna hitam', category: 'Aksesori', description: 'Tumbler hitam ditemukan di dekat ruang kelas. Pemilik dapat menyebutkan merek dan ciri khususnya.', location: 'Gedung kuliah A, lantai 2', event_date: new Date().toISOString().slice(0, 10), photo_url: '', status: 'open', created_at: new Date().toISOString(), owner_id: 'demo-owner' },
  { id: 'demo-2', report_type: 'lost', title: 'Kartu mahasiswa', category: 'Identitas', description: 'Kartu mahasiswa hilang setelah kegiatan sore. Detail nomor kartu tidak ditampilkan untuk keamanan.', location: 'Perpustakaan kampus', event_date: new Date().toISOString().slice(0, 10), photo_url: '', status: 'open', created_at: new Date().toISOString(), owner_id: 'demo-owner-2' },
  { id: 'demo-3', report_type: 'found', title: 'Kunci motor dengan gantungan', category: 'Kunci', description: 'Satu set kunci ditemukan dekat area parkir. Gantungan berwarna biru.', location: 'Parkiran timur', event_date: new Date().toISOString().slice(0, 10), photo_url: '', status: 'open', created_at: new Date().toISOString(), owner_id: 'demo-owner-3' },
]

function formatDate(value) {
  if (!value) return 'Tanggal tidak diketahui'
  return new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
}

function App() {
  const [session, setSession] = useState(null)
  const [items, setItems] = useState(isSupabaseConfigured ? [] : demoItems)
  const [claims, setClaims] = useState([])
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [page, setPage] = useState('home')
  const [authMode, setAuthMode] = useState('')
  const [selectedItem, setSelectedItem] = useState(null)
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' })
  const [reportForm, setReportForm] = useState({ report_type: 'lost', title: '', category: 'Elektronik', description: '', location: '', event_date: new Date().toISOString().slice(0, 10) })
  const [photo, setPhoto] = useState(null)
  const [claimMessage, setClaimMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const loadItems = useCallback(async () => {
    if (!isSupabaseConfigured) return
    setLoading(true)
    const { data, error } = await supabase.from('items').select('*').order('created_at', { ascending: false })
    if (error) setNotice(`Gagal memuat laporan: ${error.message}`)
    else setItems(data ?? [])
    setLoading(false)
  }, [])

  const loadClaims = useCallback(async () => {
    if (!session?.user) return
    const { data, error } = await supabase
      .from('claims')
      .select('id, item_id, claimant_id, message, status, created_at, items(title, owner_id, status)')
      .order('created_at', { ascending: false })
    if (error) setNotice(`Gagal memuat klaim: ${error.message}`)
    else setClaims(data ?? [])
  }, [session])

  useEffect(() => {
    if (!isSupabaseConfigured) return undefined
    let alive = true
    supabase.auth.getSession().then(({ data }) => {
      if (alive) setSession(data.session)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
    })
    return () => {
      alive = false
      listener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => { loadItems() }, [loadItems])
  useEffect(() => { loadClaims() }, [loadClaims])

  const visibleItems = useMemo(() => items.filter((item) => {
    const text = `${item.title} ${item.description} ${item.location} ${item.category}`.toLowerCase()
    const matchesQuery = text.includes(query.toLowerCase())
    const matchesType = typeFilter === 'all' || item.report_type === typeFilter
    const matchesCategory = categoryFilter === 'all' || item.category === categoryFilter
    return matchesQuery && matchesType && matchesCategory
  }), [items, query, typeFilter, categoryFilter])

  async function handleAuth(event) {
    event.preventDefault()
    if (!isSupabaseConfigured) return setNotice('Hubungkan Supabase terlebih dahulu untuk menggunakan akun.')
    setBusy(true)
    setNotice('')
    let result
    if (authMode === 'signup') {
      result = await supabase.auth.signUp({
        email: authForm.email,
        password: authForm.password,
        options: { data: { display_name: authForm.name } },
      })
    } else {
      result = await supabase.auth.signInWithPassword({ email: authForm.email, password: authForm.password })
    }
    setBusy(false)
    if (result.error) setNotice(result.error.message)
    else {
      setAuthMode('')
      setAuthForm({ name: '', email: '', password: '' })
      setNotice(authMode === 'signup' ? 'Akun berhasil dibuat. Periksa email bila konfirmasi email diaktifkan.' : 'Berhasil masuk.')
    }
  }

  async function handleLogout() {
    const { error } = await supabase.auth.signOut()
    setNotice(error ? error.message : 'Kamu sudah keluar dari akun.')
    setPage('home')
  }

  async function handleReport(event) {
    event.preventDefault()
    if (!session?.user) return setAuthMode('login')
    if (!isSupabaseConfigured) return setNotice('Mode demo: hubungkan Supabase untuk menyimpan laporan.')
    setBusy(true)
    setNotice('')
    let photoUrl = null
    if (photo) {
      const extension = photo.name.split('.').pop()?.toLowerCase() || 'jpg'
      const path = `${session.user.id}/${crypto.randomUUID()}.${extension}`
      const { error: uploadError } = await supabase.storage.from('item-photos').upload(path, photo, { upsert: false, contentType: photo.type })
      if (uploadError) {
        setBusy(false)
        return setNotice(`Foto gagal diunggah: ${uploadError.message}`)
      }
      const { data } = supabase.storage.from('item-photos').getPublicUrl(path)
      photoUrl = data.publicUrl
    }
    const { error } = await supabase.from('items').insert({
      ...reportForm,
      owner_id: session.user.id,
      photo_url: photoUrl,
      status: 'open',
    })
    setBusy(false)
    if (error) setNotice(`Laporan gagal disimpan: ${error.message}`)
    else {
      setReportForm({ report_type: 'lost', title: '', category: 'Elektronik', description: '', location: '', event_date: new Date().toISOString().slice(0, 10) })
      setPhoto(null)
      setPage('home')
      setNotice('Laporan berhasil dipublikasikan.')
      await loadItems()
    }
  }

  async function handleClaim(event) {
    event.preventDefault()
    if (!session?.user) return setAuthMode('login')
    if (!selectedItem || selectedItem.id.startsWith('demo-')) return setNotice('Mode demo: klaim baru tersedia setelah Supabase dihubungkan.')
    if (selectedItem.owner_id === session.user.id) return setNotice('Kamu tidak dapat mengklaim laporan milik sendiri.')
    setBusy(true)
    const { error } = await supabase.from('claims').insert({ item_id: selectedItem.id, claimant_id: session.user.id, message: claimMessage })
    setBusy(false)
    if (error) setNotice(`Klaim gagal dikirim: ${error.message}`)
    else {
      setClaimMessage('')
      setSelectedItem(null)
      setNotice('Permintaan klaim berhasil dikirim. Pemilik laporan dapat meninjaunya.')
      await loadClaims()
    }
  }

  async function updateClaimStatus(claimId, itemId, status) {
    setBusy(true)
    const { error } = await supabase.from('claims').update({ status }).eq('id', claimId)
    if (!error && status === 'approved') {
      // Trigger di database juga mengubah status barang menjadi claimed.
    }
    setBusy(false)
    if (error) setNotice(`Status klaim gagal diubah: ${error.message}`)
    else {
      setNotice(status === 'approved' ? 'Klaim disetujui. Atur proses serah terima dengan pemilik.' : 'Klaim ditolak.')
      await Promise.all([loadClaims(), loadItems()])
    }
  }

  async function markReturned(itemId) {
    setBusy(true)
    const { error } = await supabase.from('items').update({ status: 'returned' }).eq('id', itemId)
    setBusy(false)
    if (error) setNotice(`Status barang gagal diperbarui: ${error.message}`)
    else {
      setNotice('Barang ditandai sudah dikembalikan.')
      await loadItems()
    }
  }

  function openReport(type) {
    if (!session?.user) return setAuthMode('login')
    setReportForm((old) => ({ ...old, report_type: type }))
    setPage('report')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => setPage('home')} aria-label="Kembali ke beranda">
          <span className="brand-mark">FB</span>
          <span><strong>find back</strong><small>Lost Something? Find It Back.</small></span>
        </button>
        <nav className="nav-links">
          <button className={page === 'home' ? 'nav-active' : ''} onClick={() => setPage('home')}>Beranda</button>
          {session && <button className={page === 'my' ? 'nav-active' : ''} onClick={() => setPage('my')}>Aktivitas saya</button>}
        </nav>
        <div className="nav-actions">
          {session ? <><span className="user-chip">{session.user.user_metadata?.display_name || session.user.email}</span><button className="button button-light button-small" onClick={handleLogout}>Keluar</button></> : <><button className="button button-light button-small" onClick={() => setAuthMode('login')}>Masuk</button><button className="button button-primary button-small" onClick={() => setAuthMode('signup')}>Daftar</button></>}
        </div>
      </header>

      {!isSupabaseConfigured && <div className="demo-banner"><strong>Mode pratinjau.</strong> Website bisa dijelajahi dengan data contoh. Hubungkan Supabase untuk mengaktifkan akun, menyimpan laporan, upload foto, dan klaim.</div>}
      {notice && <div className="notice" role="status"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Tutup notifikasi">×</button></div>}

      {page === 'home' && <>
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow">PLATFORM LOST & FOUND</span>
            <h1>Barang hilang?<br /><em>Temukan kembali.</em></h1>
            <p>Satu tempat untuk melaporkan, mencari, dan mengembalikan barang yang hilang di kampus maupun tempat umum.</p>
            <div className="hero-actions"><button className="button button-primary" onClick={() => openReport('lost')}>＋ Laporkan barang hilang</button><button className="button button-outline" onClick={() => openReport('found')}>Saya menemukan barang</button></div>
            <div className="trust-note"><span>✓</span> Informasi lebih terpusat · Proses klaim lebih terarah</div>
          </div>
          <div className="hero-art" aria-hidden="true"><div className="art-circle circle-one"></div><div className="art-circle circle-two"></div><div className="finder-card"><div className="finder-top"><span className="finder-dot"></span><span className="finder-dot"></span><span className="finder-dot"></span><span className="finder-label">FIND BACK</span></div><div className="finder-icon">⌕</div><div className="finder-lines"><b>Searching for your item...</b><span>Location matched</span></div><div className="finder-success">✓ Match found</div></div><div className="floating-tag tag-wallet">👛 Dompet</div><div className="floating-tag tag-keys">🔑 Kunci</div><div className="floating-tag tag-card">🎓 Kartu mahasiswa</div></div>
        </section>

        <section className="quick-stats"><div><strong>{items.length}</strong><span>Laporan ditampilkan</span></div><div><strong>2</strong><span>Jenis laporan</span></div><div><strong>1</strong><span>Tempat pencarian</span></div></section>

        <section className="listing-section" id="daftar-barang">
          <div className="section-heading"><div><span className="eyebrow">TEMUKAN LAPORAN</span><h2>Cari barang kamu</h2><p>Gunakan kata kunci, kategori, atau jenis laporan untuk mempersempit pencarian.</p></div><span className="results-count">{visibleItems.length} hasil</span></div>
          <div className="filters"><label className="search-field"><span>⌕</span><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari nama barang, lokasi, atau deskripsi..." /></label><select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="Filter jenis laporan"><option value="all">Semua laporan</option><option value="lost">Barang hilang</option><option value="found">Barang ditemukan</option></select><select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} aria-label="Filter kategori"><option value="all">Semua kategori</option>{CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select></div>
          {loading ? <div className="empty-state">Memuat laporan...</div> : visibleItems.length ? <div className="item-grid">{visibleItems.map((item) => <article className="item-card" key={item.id}><div className={`item-visual ${item.report_type}`}>{item.photo_url ? <img src={item.photo_url} alt={item.title} /> : <span>{item.report_type === 'lost' ? '⌕' : '✓'}</span>}<label className={`type-pill ${item.report_type}`}>{item.report_type === 'lost' ? 'Hilang' : 'Ditemukan'}</label></div><div className="item-card-body"><div className="item-meta"><span>{item.category}</span><span>•</span><span>{formatDate(item.event_date)}</span></div><h3>{item.title}</h3><p className="item-location">⌖ {item.location}</p><p className="item-description">{item.description}</p><div className="item-card-footer"><span className={`status-pill ${item.status}`}>{item.status === 'open' ? 'Masih dicari' : item.status === 'claimed' ? 'Dalam proses klaim' : 'Sudah kembali'}</span><button className="text-button" onClick={() => setSelectedItem(item)}>Lihat detail →</button></div></div></article>)}</div> : <div className="empty-state"><div>⌕</div><strong>Belum ada laporan yang cocok</strong><span>Coba kata kunci atau filter yang berbeda.</span></div>}
        </section>
        <section className="how-section"><div className="section-heading centered"><div><span className="eyebrow">MUDAH DIGUNAKAN</span><h2>Bagaimana Find Back bekerja?</h2><p>Tiga langkah sederhana untuk membantu barang kembali ke pemiliknya.</p></div></div><div className="how-grid"><div className="how-card"><span className="step-number">01</span><div className="how-icon">✎</div><h3>Buat laporan</h3><p>Laporkan barang hilang atau barang yang kamu temukan dengan informasi yang jelas.</p></div><div className="how-card"><span className="step-number">02</span><div className="how-icon">⌕</div><h3>Cari dan cocokkan</h3><p>Telusuri laporan berdasarkan nama barang, kategori, dan lokasi kejadian.</p></div><div className="how-card"><span className="step-number">03</span><div className="how-icon">✓</div><h3>Ajukan klaim</h3><p>Hubungi pemilik laporan melalui proses klaim dan verifikasi ciri barang.</p></div></div></section>
      </>}

      {page === 'report' && <main className="form-page"><button className="back-link" onClick={() => setPage('home')}>← Kembali ke beranda</button><div className="form-heading"><span className="eyebrow">LAPORKAN BARANG</span><h1>{reportForm.report_type === 'lost' ? 'Barang apa yang hilang?' : 'Barang apa yang kamu temukan?'}</h1><p>Isi informasi di bawah ini. Jangan cantumkan data sensitif seperti PIN, kata sandi, atau nomor identitas lengkap.</p></div><form className="panel form-panel" onSubmit={handleReport}><div className="form-toggle"><button type="button" className={reportForm.report_type === 'lost' ? 'selected' : ''} onClick={() => setReportForm({ ...reportForm, report_type: 'lost' })}>Saya kehilangan barang</button><button type="button" className={reportForm.report_type === 'found' ? 'selected' : ''} onClick={() => setReportForm({ ...reportForm, report_type: 'found' })}>Saya menemukan barang</button></div><div className="form-grid"><label className="field full"><span>Nama barang *</span><input required maxLength="90" value={reportForm.title} onChange={(e) => setReportForm({ ...reportForm, title: e.target.value })} placeholder="Contoh: Tumbler biru" /></label><label className="field"><span>Kategori *</span><select value={reportForm.category} onChange={(e) => setReportForm({ ...reportForm, category: e.target.value })}>{CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select></label><label className="field"><span>Tanggal kejadian *</span><input required type="date" max={new Date().toISOString().slice(0, 10)} value={reportForm.event_date} onChange={(e) => setReportForm({ ...reportForm, event_date: e.target.value })} /></label><label className="field full"><span>Lokasi kejadian *</span><input required maxLength="160" value={reportForm.location} onChange={(e) => setReportForm({ ...reportForm, location: e.target.value })} placeholder="Contoh: Perpustakaan, lantai 2" /></label><label className="field full"><span>Deskripsi *</span><textarea required minLength="10" maxLength="1200" rows="4" value={reportForm.description} onChange={(e) => setReportForm({ ...reportForm, description: e.target.value })} placeholder="Jelaskan ciri umum barang. Simpan ciri khusus sebagai bukti saat klaim." /></label><label className="field full"><span>Foto barang (opsional, maksimal 5 MB)</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setPhoto(e.target.files?.[0] || null)} /><small>Hindari menampilkan nomor kartu, alamat rumah, atau informasi pribadi pada foto.</small></label></div><button className="button button-primary submit-button" disabled={busy}>{busy ? 'Menyimpan...' : 'Publikasikan laporan'}</button></form></main>}

      {page === 'my' && <main className="form-page"><div className="form-heading"><span className="eyebrow">AKUN SAYA</span><h1>Aktivitas saya</h1><p>Lihat laporan yang kamu buat dan klaim yang masuk atau kamu ajukan.</p></div><section className="panel activity-panel"><h2>Klaim masuk dan diajukan</h2>{claims.length ? claims.map((claim) => <div className="claim-row" key={claim.id}><div><strong>{claim.items?.title || 'Laporan barang'}</strong><p>{claim.message}</p><small>{formatDate(claim.created_at?.slice(0, 10))} · {claim.status}</small></div>{claim.items?.owner_id === session?.user?.id && claim.status === 'pending' ? <div className="claim-actions"><button className="button button-primary button-small" disabled={busy} onClick={() => updateClaimStatus(claim.id, claim.item_id, 'approved')}>Setujui</button><button className="button button-light button-small" disabled={busy} onClick={() => updateClaimStatus(claim.id, claim.item_id, 'rejected')}>Tolak</button></div> : <span className={`status-pill ${claim.status}`}>{claim.status === 'pending' ? 'Menunggu' : claim.status === 'approved' ? 'Disetujui' : 'Ditolak'}</span>}</div>) : <div className="empty-state compact">Belum ada klaim.</div>}</section><section className="panel activity-panel"><h2>Laporan saya</h2>{items.filter((item) => item.owner_id === session?.user?.id).length ? items.filter((item) => item.owner_id === session?.user?.id).map((item) => <div className="claim-row" key={item.id}><div><strong>{item.title}</strong><p>{item.report_type === 'lost' ? 'Barang hilang' : 'Barang ditemukan'} · {item.location}</p><small>{formatDate(item.event_date)}</small></div><div className="claim-actions"><span className={`status-pill ${item.status}`}>{item.status === 'open' ? 'Aktif' : item.status === 'claimed' ? 'Dalam proses' : 'Dikembalikan'}</span>{item.status === 'claimed' && <button className="button button-primary button-small" disabled={busy} onClick={() => markReturned(item.id)}>Tandai kembali</button>}</div></div>) : <div className="empty-state compact">Kamu belum membuat laporan.</div>}</section></main>}

      <footer className="footer"><div className="footer-brand"><span className="brand-mark">FB</span><div><strong>find back</strong><small>Lost Something? Find It Back.</small></div></div><p>Membangun lingkungan yang saling membantu, satu barang pada satu waktu.</p><span>© {new Date().getFullYear()} Find Back · Project prototype</span></footer>

      {authMode && <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setAuthMode('') }}><section className="modal auth-modal"><button className="modal-close" onClick={() => setAuthMode('')} aria-label="Tutup">×</button><span className="eyebrow">SELAMAT DATANG DI FIND BACK</span><h2>{authMode === 'signup' ? 'Buat akun baru' : 'Masuk ke akun'}</h2><p>{authMode === 'signup' ? 'Daftar agar kamu bisa membuat laporan dan mengajukan klaim.' : 'Masuk untuk mengelola laporan dan klaim barang.'}</p><form onSubmit={handleAuth} className="auth-form">{authMode === 'signup' && <label className="field"><span>Nama</span><input required value={authForm.name} onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })} placeholder="Nama kamu" /></label>}<label className="field"><span>Email</span><input type="email" required value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} placeholder="nama@email.com" /></label><label className="field"><span>Password (minimal 6 karakter)</span><input type="password" minLength="6" required value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} placeholder="••••••••" /></label><button className="button button-primary submit-button" disabled={busy}>{busy ? 'Memproses...' : authMode === 'signup' ? 'Daftar' : 'Masuk'}</button></form><div className="auth-switch">{authMode === 'signup' ? 'Sudah punya akun?' : 'Belum punya akun?'} <button onClick={() => setAuthMode(authMode === 'signup' ? 'login' : 'signup')}>{authMode === 'signup' ? 'Masuk' : 'Daftar'}</button></div></section></div>}

      {selectedItem && <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelectedItem(null) }}><section className="modal detail-modal"><button className="modal-close" onClick={() => setSelectedItem(null)} aria-label="Tutup">×</button><div className={`detail-visual ${selectedItem.report_type}`}>{selectedItem.photo_url ? <img src={selectedItem.photo_url} alt={selectedItem.title} /> : <span>{selectedItem.report_type === 'lost' ? '⌕' : '✓'}</span>}</div><span className={`type-pill ${selectedItem.report_type}`}>{selectedItem.report_type === 'lost' ? 'Barang hilang' : 'Barang ditemukan'}</span><h2>{selectedItem.title}</h2><div className="detail-meta">{selectedItem.category} · {formatDate(selectedItem.event_date)} · {selectedItem.location}</div><p>{selectedItem.description}</p>{selectedItem.status === 'open' && <form className="claim-form" onSubmit={handleClaim}><label className="field"><span>Ajukan klaim / pesan untuk pelapor</span><textarea required minLength="10" maxLength="700" rows="3" value={claimMessage} onChange={(e) => setClaimMessage(e.target.value)} placeholder="Jelaskan alasan kamu merasa barang ini milikmu. Jangan kirim PIN atau password." /></label><button className="button button-primary submit-button" disabled={busy}>{busy ? 'Mengirim...' : 'Ajukan klaim'}</button></form>}{selectedItem.status !== 'open' && <p className="muted-note">Laporan ini sudah tidak menerima klaim baru.</p>}</section></div>}
    </div>
  )
}

export default App
