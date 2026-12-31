import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { supabase, backendReady } from './lib/supabase'
import {
  Search, ShoppingBag, Heart, UserRound, Menu, X, ArrowRight, Plus, Minus,
  Sparkles, PackageCheck, Truck, ShieldCheck, Instagram, ChevronRight, LogOut,
  LayoutDashboard, Box, ClipboardList, Tag, Trash2, Pencil, Check, Mail
} from 'lucide-react'

type Product = {
  id: string; name: string; slug: string; description: string; category: string
  price: number; compare_at_price: number | null; stock: number; image_url: string | null
  is_active: boolean; featured: boolean
}
type CartLine = { product: Product; quantity: number }
type Order = { id: string; status: string; total: number; created_at: string; shipping_address: any }

const demoProducts: Product[] = [
  { id:'demo-1', name:'Sac City Canvas', slug:'sac-city-canvas', description:'Un sac quotidien au style minimaliste, pensé pour accompagner toutes vos journées.', category:'Accessoires', price:24.9, compare_at_price:34.9, stock:18, image_url:'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=900', is_active:true, featured:true },
  { id:'demo-2', name:'Chemise Studio', slug:'chemise-studio', description:'Une chemise polyvalente aux lignes épurées et à la coupe décontractée.', category:'Vêtements', price:39.9, compare_at_price:49.9, stock:12, image_url:'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?w=900', is_active:true, featured:true },
  { id:'demo-3', name:'Sneakers Motion', slug:'sneakers-motion', description:'Des sneakers au design contemporain pour vos journées actives.', category:'Chaussures', price:59.9, compare_at_price:74.9, stock:9, image_url:'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=900', is_active:true, featured:true },
  { id:'demo-4', name:'Lunettes Solstice', slug:'lunettes-solstice', description:'Une monture moderne et légère pour compléter votre tenue.', category:'Accessoires', price:19.9, compare_at_price:null, stock:25, image_url:'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=900', is_active:true, featured:false },
  { id:'demo-5', name:'Pull Essential', slug:'pull-essential', description:'Un pull doux et confortable, facile à associer toute l’année.', category:'Vêtements', price:44.9, compare_at_price:54.9, stock:14, image_url:'https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=900', is_active:true, featured:false },
  { id:'demo-6', name:'Montre Minimal', slug:'montre-minimal', description:'Une montre au cadran sobre et au bracelet élégant.', category:'Accessoires', price:69.9, compare_at_price:null, stock:7, image_url:'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=900', is_active:true, featured:false }
]
const money = (n: number) => new Intl.NumberFormat('fr-FR', { style:'currency', currency:'EUR' }).format(n || 0)
const statusLabels: Record<string,string> = { confirmed:'Confirmée', preparing:'En préparation', shipped:'Expédiée', in_transit:'En transit', out_for_delivery:'En livraison', delivered:'Livrée', cancelled:'Annulée' }

const countryCodes = 'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ')
const countryNames = new Intl.DisplayNames(['fr'], { type:'region' })
const countries = countryCodes.map(code=>({code,name:countryNames.of(code)||code})).sort((a,b)=>a.name.localeCompare(b.name,'fr'))

export default function App() {
  const [products,setProducts] = useState<Product[]>([])
  const [loading,setLoading] = useState(true)
  const [user,setUser] = useState<any>(null)
  const [isAdmin,setIsAdmin] = useState(false)
  const [query,setQuery] = useState('')
  const [category,setCategory] = useState('Tout voir')
  const [cart,setCart] = useState<CartLine[]>(()=>{try{return JSON.parse(localStorage.getItem('master-shop-cart')||'[]')}catch{return []}})
  const [favorites,setFavorites] = useState<string[]>(()=>{try{return JSON.parse(localStorage.getItem('master-shop-favorites')||'[]')}catch{return []}})
  const [drawer,setDrawer] = useState<'cart'|'favorites'|'account'|'admin'|null>(null)
  const [authMode,setAuthMode] = useState<'login'|'signup'>('login')
  const [authEmail,setAuthEmail] = useState('')
  const [authPassword,setAuthPassword] = useState('')
  const [authMessage,setAuthMessage] = useState('')
  const [notice,setNotice] = useState('')
  const [orders,setOrders] = useState<Order[]>([])
  const [adminTab,setAdminTab] = useState<'overview'|'products'|'orders'>('overview')
  const [editing,setEditing] = useState<Product|null>(null)
  const [productForm,setProductForm] = useState({name:'',description:'',category:'Vêtements',price:'',compare_at_price:'',stock:'0',image_url:'',featured:false})
  const [productImageFile,setProductImageFile] = useState<File|null>(null)
  const [uploadingImage,setUploadingImage] = useState(false)
  const [checkout,setCheckout] = useState(false)
  const [address,setAddress] = useState({recipient_name:'',phone:'',country:'France',region:'',city:'',neighborhood:'',street:'',building_number:'',postal_code:'',instructions:''})
  const [mobileMenu,setMobileMenu] = useState(false)
  const [cityOptions,setCityOptions] = useState<string[]>([])
  const [citiesLoading,setCitiesLoading] = useState(false)
  const [customCity,setCustomCity] = useState(false)
  useEffect(() => {
    let cancelled = false
    setCityOptions([])
    setCustomCity(false)
    setAddress(a=>({...a,city:'',neighborhood:''}))
    setCitiesLoading(true)
    fetch('https://countriesnow.space/api/v0.1/countries/cities', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({country:address.country})
    }).then(r=>r.json()).then(data=>{
      if(cancelled) return
      const list = Array.isArray(data?.data) ? data.data.filter((x:any)=>typeof x==='string').sort((a:string,b:string)=>a.localeCompare(b,'fr')) : []
      setCityOptions(list)
    }).catch(()=>{if(!cancelled)setCityOptions([])}).finally(()=>{if(!cancelled)setCitiesLoading(false)})
    return ()=>{cancelled=true}
  },[address.country])

  const loadProducts = async () => {
    if (!supabase) { setProducts(demoProducts); setLoading(false); return }
    const { data,error } = await supabase.from('shop_products').select('*').eq('is_active',true).order('featured',{ascending:false}).order('created_at',{ascending:false})
    if (error) setNotice('Connexion boutique momentanément indisponible.')
    setProducts((data as Product[] | null) ?? [])
    setLoading(false)
  }
  const loadOrders = async () => {
    if (!supabase || !user) return
    const { data } = await supabase.from('shop_orders').select('*').order('created_at',{ascending:false}).limit(30)
    setOrders((data as Order[] | null) ?? [])
  }
  const checkAdmin = async () => {
    if (!supabase || !user) { setIsAdmin(false); return }
    const { data } = await supabase.rpc('shop_is_admin')
    setIsAdmin(Boolean(data))
  }
  useEffect(() => {
    void loadProducts()
    if (!supabase) return
    supabase.auth.getSession().then(({data}) => setUser(data.session?.user ?? null))
    const { data:listener } = supabase.auth.onAuthStateChange((_event,session) => setUser(session?.user ?? null))
    return () => listener.subscription.unsubscribe()
  },[])
  useEffect(() => { void checkAdmin(); void loadOrders() },[user])
  useEffect(() => {
    if (!notice) return
    const t = window.setTimeout(() => setNotice(''),3500)
    return () => window.clearTimeout(t)
  },[notice])
  useEffect(() => { localStorage.setItem('master-shop-cart',JSON.stringify(cart)) },[cart])
  useEffect(() => { localStorage.setItem('master-shop-favorites',JSON.stringify(favorites)) },[favorites])
  useEffect(() => {
    if (!supabase || !user) return
    supabase.from('shop_favorites').select('product_id').then(({data}) => { if(data) setFavorites(v=>Array.from(new Set([...v,...data.map((x:any)=>x.product_id)]))) })
  },[user])

  const categoryOptions = useMemo(() => ['Tout voir', ...Array.from(new Set(products.map(p => p.category).filter(Boolean)))], [products])
  const filtered = useMemo(() => products.filter(p =>
    (category === 'Tout voir' || p.category === category) &&
    (p.name.toLowerCase().includes(query.toLowerCase()) || p.description.toLowerCase().includes(query.toLowerCase()))
  ),[products,category,query])
  const totalItems = cart.reduce((s,l)=>s+l.quantity,0)
  const subtotal = cart.reduce((s,l)=>s+l.product.price*l.quantity,0)
  const addToCart = (product:Product) => { if(product.stock<1){setNotice('Cet article est indisponible.');return} setCart(prev => {
    const found = prev.find(l=>l.product.id===product.id)
    if (found) return prev.map(l=>l.product.id===product.id?{...l,quantity:Math.min(l.quantity+1,product.stock)}:l)
    return [...prev,{product,quantity:1}]
  }) }
  const changeQty = (id:string,delta:number) => setCart(prev=>prev.map(l=>l.product.id===id?{...l,quantity:Math.max(0,Math.min(l.quantity+delta,l.product.stock))}:l).filter(l=>l.quantity>0))
  const toggleFavorite = async (id:string) => {
    if (!user || !supabase) { setFavorites(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]); setNotice('Favoris mis à jour sur cet appareil. Connecte-toi pour les synchroniser.'); return }
    if (favorites.includes(id)) {
      await supabase.from('shop_favorites').delete().eq('product_id',id).eq('user_id',user.id)
      setFavorites(v=>v.filter(x=>x!==id))
    } else {
      await supabase.from('shop_favorites').insert({product_id:id,user_id:user.id})
      setFavorites(v=>[...v,id])
    }
  }
  const authenticate = async (e:FormEvent) => {
    e.preventDefault(); setAuthMessage('')
    if (!supabase) { setAuthMessage('La connexion sera disponible après configuration Supabase.'); return }
    const result = authMode==='login'
      ? await supabase.auth.signInWithPassword({email:authEmail,password:authPassword})
      : await supabase.auth.signUp({email:authEmail,password:authPassword})
    if (result.error) setAuthMessage(result.error.message)
    else setAuthMessage(authMode==='signup'?'Compte créé. Vérifie ton e-mail si une confirmation est demandée.':'Connexion réussie.')
  }
  const signOut = async () => { await supabase?.auth.signOut(); setDrawer(null); setIsAdmin(false); setOrders([]) }
  const placeOrder = async (e:FormEvent) => {
    e.preventDefault()
    if (!supabase || !user) { setNotice('Connecte-toi pour passer commande.'); setDrawer('account'); return }
    const {data,error} = await supabase.rpc('shop_place_order',{p_items:cart.map(l=>({product_id:l.product.id,quantity:l.quantity})),p_address:address})
    if (error) { setNotice(error.message); return }
    setCart([]); setCheckout(false); setDrawer('account'); setNotice('Commande enregistrée !')
    await loadOrders(); void data
  }
  const startNewProduct = () => { setEditing(null); setProductImageFile(null); setProductForm({name:'',description:'',category:'Vêtements',price:'',compare_at_price:'',stock:'0',image_url:'',featured:false}) }
  const editProduct = (p:Product) => {
    setEditing(p); setProductImageFile(null); setProductForm({name:p.name,description:p.description,category:p.category,price:String(p.price),compare_at_price:p.compare_at_price?String(p.compare_at_price):'',stock:String(p.stock),image_url:p.image_url??'',featured:p.featured})
  }
  const saveProduct = async (e:FormEvent) => {
    e.preventDefault()
    if (!supabase || !isAdmin) return
    setUploadingImage(true)
    let imageUrl = productForm.image_url || null
    if (productImageFile) {
      const safeName = productImageFile.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9._-]/g,'-')
      const path = `${user.id}/${crypto.randomUUID()}-${safeName}`
      const {error:uploadError} = await supabase.storage.from('shop-products').upload(path,productImageFile,{cacheControl:'3600',upsert:false,contentType:productImageFile.type})
      if (uploadError) { setUploadingImage(false); setNotice(`Échec de l’envoi de la photo : ${uploadError.message}`); return }
      imageUrl = supabase.storage.from('shop-products').getPublicUrl(path).data.publicUrl
    }
    const slug = (productForm.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'article') + (editing ? '' : '-' + Date.now().toString().slice(-5))
    const payload = {name:productForm.name,slug,description:productForm.description,category:productForm.category,price:Number(productForm.price),compare_at_price:productForm.compare_at_price?Number(productForm.compare_at_price):null,stock:Number(productForm.stock),image_url:imageUrl,featured:productForm.featured,is_active:true}
    const result = editing ? await supabase.from('shop_products').update(payload).eq('id',editing.id) : await supabase.from('shop_products').insert(payload)
    setUploadingImage(false)
    if (result.error) { setNotice(result.error.message); return }
    setEditing(null); setProductImageFile(null); await loadProducts(); setNotice('Article enregistré avec sa photo.')
  }
  const deleteProduct = async (id:string) => {
    if (!supabase || !isAdmin || !window.confirm('Supprimer cet article ?')) return
    const {error} = await supabase.from('shop_products').delete().eq('id',id)
    if (error) setNotice(error.message); else { await loadProducts(); setNotice('Article supprimé.') }
  }
  const updateOrder = async (id:string,status:string) => {
    if (!supabase || !isAdmin) return
    const {error} = await supabase.from('shop_orders').update({status,updated_at:new Date().toISOString()}).eq('id',id)
    if (error) setNotice(error.message); else { await loadOrders(); setNotice('Statut de commande mis à jour.') }
  }

  return <div className="site-shell">
    <div className="announcement"><Sparkles size={14}/> La nouvelle sélection est arrivée <span>—</span> Livraison selon zones disponibles</div>
    <header className="header">
      <button className="icon-btn mobile-only" onClick={()=>setMobileMenu(!mobileMenu)} aria-label="Menu">{mobileMenu?<X/>:<Menu/>}</button>
      <a className="brand" href="#" onClick={()=>{setCategory('Tout voir');setQuery('')}}><span className="brand-mark">M.</span><span>MASTER<span className="brand-light">SHOP</span></span></a>
      <nav className={mobileMenu?'nav nav-open':'nav'}>
        <a href="#collection" onClick={()=>setMobileMenu(false)}>Boutique</a><a href="#selection" onClick={()=>setMobileMenu(false)}>Sélection</a><a href="#about" onClick={()=>setMobileMenu(false)}>Notre univers</a>
      </nav>
      <div className="header-actions">
        <label className="search-box"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher un article"/></label>
        <button className="icon-btn" onClick={()=>setDrawer('account')} aria-label="Compte"><UserRound size={19}/></button>
        <button className="icon-btn favorite-head" onClick={()=>setDrawer('favorites')} aria-label="Favoris"><Heart size={19}/></button>
        <button className="bag-btn" onClick={()=>setDrawer('cart')} aria-label="Panier"><ShoppingBag size={19}/><span>Panier</span><b>{totalItems}</b></button>
      </div>
    </header>

    <main>
      <section className="hero">
        <div className="hero-copy"><div className="eyebrow"><span className="eyebrow-line"/> LE STYLE, SANS COMPROMIS</div><h1>Shop the<br/><em>moment.</em></h1><p>Les pièces qu’on aime. Les détails qui changent tout. Découvre une sélection pensée pour ton quotidien.</p><div className="hero-cta"><a className="button button-dark" href="#collection">Découvrir la collection <ArrowRight size={17}/></a><span className="hero-note">NOUVEAUTÉS · SÉLECTION DU MOMENT</span></div><div className="hero-stats"><div><strong>01</strong><span>Une sélection<br/>soignée</span></div><div><strong>02</strong><span>Un style<br/>qui te ressemble</span></div><div><strong>03</strong><span>Une expérience<br/>simple</span></div></div></div>
        <div className="hero-visual"><div className="hero-image-wrap"><img src="https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1200" alt="Sélection mode Master Shop"/><div className="image-label"><span>THE NEW EDIT</span><strong>Édition<br/>quotidienne.</strong><ArrowRight size={20}/></div></div><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="floating-cart"><ShoppingBag size={19}/><span>Ton prochain coup de cœur</span><Heart size={16}/></div><div className="hero-index">MS / 2026</div></div>
      </section>

      <section className="trust-strip"><div><Truck/><span><b>Expédition suivie</b><small>Selon destination</small></span></div><div><ShieldCheck/><span><b>Commande sécurisée</b><small>Données protégées</small></span></div><div><PackageCheck/><span><b>Suivi de commande</b><small>À chaque étape</small></span></div><div><Sparkles/><span><b>Sélection soignée</b><small>Des essentiels à découvrir</small></span></div></section>

      <section className="collection section" id="collection">
        <div className="section-heading"><div><div className="eyebrow"><span className="eyebrow-line"/> À DÉCOUVRIR</div><h2>La sélection <em>du moment.</em></h2></div><p>Des essentiels choisis avec attention.<br/>Trouve ta prochaine pièce préférée.</p></div>
        <div className="category-row">{categoryOptions.map(c=><button key={c} className={category===c?'category active':'category'} onClick={()=>setCategory(c)}>{c}</button>)}<span className="result-count">{filtered.length} articles</span></div>
        {loading?<div className="empty-state">Chargement de la collection…</div>:filtered.length===0?<div className="empty-state"><ShoppingBag size={28}/><h3>La collection se prépare.</h3><p>Les nouveautés arrivent bientôt.</p></div>:<div className="product-grid">{filtered.map((p,i)=><article className="product-card" key={p.id}><div className="product-photo"><img src={p.image_url||'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=900'} alt={p.name}/>{p.featured&&<span className="product-tag">COUP DE CŒUR</span>}<button className={favorites.includes(p.id)?'heart-btn liked':'heart-btn'} onClick={()=>void toggleFavorite(p.id)} aria-label="Ajouter aux favoris"><Heart size={18} fill={favorites.includes(p.id)?'currentColor':'none'}/></button><button className="quick-add" onClick={()=>{addToCart(p);setNotice('Ajouté au panier.')}}><Plus size={16}/> Ajouter au panier</button></div><div className="product-info"><div><span className="product-category">{p.category}</span><h3>{p.name}</h3></div><div className="product-price"><b>{money(p.price)}</b>{p.compare_at_price&&<del>{money(p.compare_at_price)}</del>}</div></div><div className="stock-note">{p.stock>0? 'En stock':'Indisponible'}</div></article>)}</div>}
      </section>

      <section className="editorial" id="selection"><div className="editorial-image"><img src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200" alt="Univers mode et accessoires"/></div><div className="editorial-copy"><div className="eyebrow"><span className="eyebrow-line"/> MASTER SHOP EDIT</div><h2>Le bon choix.<br/><em>Au bon moment.</em></h2><p>Une boutique pensée pour aller à l’essentiel : des produits inspirants, une navigation claire et toutes tes commandes au même endroit.</p><a className="text-link" href="#collection">Explorer la boutique <ArrowRight size={17}/></a><span className="editorial-watermark">MS.</span></div></section>

      <section className="about section" id="about"><div className="eyebrow"><span className="eyebrow-line"/> POUR TON QUOTIDIEN</div><h2>Simple à parcourir.<br/><em>Facile à adopter.</em></h2><div className="about-grid"><div><span>01 / DÉCOUVRIR</span><Search/><h3>Trouve ton style</h3><p>Explore les catégories et retrouve rapidement les articles qui te plaisent.</p></div><div><span>02 / SÉLECTIONNER</span><Heart/><h3>Garde tes favoris</h3><p>Enregistre tes coups de cœur dans ton espace personnel.</p></div><div><span>03 / RECEVOIR</span><Truck/><h3>Suis ta commande</h3><p>Retrouve les étapes de préparation et de livraison depuis ton compte.</p></div></div></section>
    </main>
    <footer className="footer"><a className="brand footer-brand" href="#"><span className="brand-mark">M.</span><span>MASTER<span className="brand-light">SHOP</span></span></a><p>La sélection qui fait la différence.</p><div><a href="#collection">Boutique</a><a href="#about">À propos</a><a href="mailto:admin_shop@gmail.com">Contact</a></div><small>© {new Date().getFullYear()} Master Shop. Tous droits réservés.</small></footer>

    {notice&&<div className="toast"><Check size={17}/>{notice}<button onClick={()=>setNotice('')}><X size={15}/></button></div>}
    {drawer&&<div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget){setDrawer(null);setCheckout(false)}}}><aside className="drawer">
      <div className="drawer-head"><div><span className="eyebrow">MASTER SHOP</span><h2>{drawer==='cart'?'Ton panier':drawer==='favorites'?'Mes favoris':drawer==='account'?'Mon espace':'Espace vendeur'}</h2></div><button className="icon-btn" onClick={()=>{setDrawer(null);setCheckout(false)}}><X/></button></div>
      {drawer==='favorites'&&<div className="drawer-content"><div className="cart-lines">{products.filter(p=>favorites.includes(p.id)).map(p=><div className="cart-line" key={p.id}><img src={p.image_url||''} alt={p.name}/><div className="cart-line-main"><b>{p.name}</b><span>{money(p.price)}</span><button className="back-link" onClick={()=>{addToCart(p);setNotice('Ajouté au panier.')}}>Ajouter au panier</button></div><button className="remove-btn" aria-label="Retirer des favoris" onClick={()=>void toggleFavorite(p.id)}><Heart size={16} fill="currentColor"/></button></div>)}</div>{products.filter(p=>favorites.includes(p.id)).length===0&&<div className="empty-cart"><Heart size={32}/><h3>Aucun favori pour le moment.</h3><p>Touche le cœur d’un article pour le retrouver ici.</p><button className="button button-dark" onClick={()=>setDrawer(null)}>Découvrir la boutique</button></div>}</div>}
      {drawer==='cart'&&<div className="drawer-content">
        {cart.length===0?<div className="empty-cart"><ShoppingBag size={34}/><h3>Ton panier est vide.</h3><p>Quelques belles découvertes t’attendent.</p><button className="button button-dark" onClick={()=>setDrawer(null)}>Continuer mes achats</button></div>:!checkout?<><div className="cart-lines">{cart.map(l=><div className="cart-line" key={l.product.id}><img src={l.product.image_url||''} alt=""/><div className="cart-line-main"><b>{l.product.name}</b><span>{money(l.product.price)}</span><div className="qty"><button onClick={()=>changeQty(l.product.id,-1)}><Minus size={13}/></button><span>{l.quantity}</span><button onClick={()=>changeQty(l.product.id,1)}><Plus size={13}/></button></div></div><button className="remove-btn" onClick={()=>setCart(v=>v.filter(x=>x.product.id!==l.product.id))}><Trash2 size={16}/></button></div>)}</div><div className="cart-summary"><div><span>Sous-total</span><b>{money(subtotal)}</b></div><small>Les frais et disponibilités de livraison sont confirmés selon la destination.</small><button className="button button-dark full" onClick={()=>{if(!user){setDrawer('account');setNotice('Connecte-toi avant de valider ton panier.')}else setCheckout(true)}}>Continuer vers la livraison <ArrowRight size={17}/></button></div></>:<form className="address-form" onSubmit={placeOrder}><h3>Adresse de livraison</h3><div className="form-grid"><label>Nom complet<input required value={address.recipient_name} onChange={e=>setAddress({...address,recipient_name:e.target.value})}/></label><label>Téléphone avec indicatif<input required placeholder="+33…" value={address.phone} onChange={e=>setAddress({...address,phone:e.target.value})}/></label><label>Pays<select required value={address.country} onChange={e=>setAddress({...address,country:e.target.value,city:'',neighborhood:''})}>{countries.map(c=><option key={c.code} value={c.name}>{c.name}</option>)}</select></label><label>Région / Province<input value={address.region} onChange={e=>setAddress({...address,region:e.target.value})}/></label><label>Ville{citiesLoading&&<small>Chargement des villes…</small>}{!customCity&&cityOptions.length>0?<select required value={address.city} onChange={e=>{if(e.target.value==='__other__'){setCustomCity(true);setAddress({...address,city:''})}else setAddress({...address,city:e.target.value,neighborhood:''})}}><option value="">Choisir une ville</option>{cityOptions.map(city=><option key={city} value={city}>{city}</option>)}<option value="__other__">Autre ville…</option></select>:<input required value={address.city} placeholder="Saisir la ville" onChange={e=>setAddress({...address,city:e.target.value,neighborhood:''})}/ >}{customCity&&<button type="button" className="back-link" onClick={()=>{setCustomCity(false);setAddress({...address,city:''})}}>Choisir dans la liste</button>}</label><label>Quartier<input value={address.neighborhood} placeholder="Saisir le quartier" onChange={e=>setAddress({...address,neighborhood:e.target.value})}/></label><label>Rue / Avenue<input required value={address.street} onChange={e=>setAddress({...address,street:e.target.value})}/></label><label>N° bâtiment / maison<input value={address.building_number} onChange={e=>setAddress({...address,building_number:e.target.value})}/></label><label>Code postal<input value={address.postal_code} onChange={e=>setAddress({...address,postal_code:e.target.value})}/></label><label className="wide">Instructions de livraison<textarea value={address.instructions} onChange={e=>setAddress({...address,instructions:e.target.value})}/></label></div><div className="payment-note"><ShieldCheck size={18}/><span><b>Paiement</b><small>Le paiement en ligne sera activé après configuration du compte marchand. Cette commande est enregistrée en attente de confirmation.</small></span></div><div className="cart-summary"><div><span>Total estimé</span><b>{money(subtotal)}</b></div><button className="button button-dark full" type="submit">Confirmer la demande de commande <ArrowRight size={17}/></button><button type="button" className="back-link" onClick={()=>setCheckout(false)}>Retour au panier</button></div></form>}
      </div>}
      {drawer==='account'&&<div className="drawer-content">{user?<><div className="account-card"><div className="avatar">{(user.email||'M')[0].toUpperCase()}</div><div><b>{user.email}</b><small>{isAdmin?'Compte vendeur':'Compte client'}</small></div></div>{isAdmin&&<button className="button button-dark full" onClick={()=>setDrawer('admin')}><LayoutDashboard size={17}/> Ouvrir le tableau vendeur</button>}<h3 className="subheading">Mes commandes</h3>{orders.length===0?<p className="muted">Aucune commande pour le moment.</p>:orders.map(o=><div className="order-card" key={o.id}><div><b>#{o.id.slice(0,8).toUpperCase()}</b><span>{new Date(o.created_at).toLocaleDateString('fr-FR')}</span></div><div><b>{money(o.total)}</b><span className="status-pill">{statusLabels[o.status]||o.status}</span></div></div>)}<button className="logout-btn" onClick={()=>void signOut()}><LogOut size={16}/> Se déconnecter</button></>:<form className="auth-form" onSubmit={authenticate}><p className="muted">Connecte-toi pour retrouver tes commandes et tes favoris.</p><label>Adresse e-mail<input type="email" required value={authEmail} onChange={e=>setAuthEmail(e.target.value)} placeholder="toi@exemple.com"/></label><label>Mot de passe<input type="password" minLength={8} required value={authPassword} onChange={e=>setAuthPassword(e.target.value)} placeholder="8 caractères minimum"/></label><button className="button button-dark full">{authMode==='login'?'Se connecter':'Créer mon compte'} <ArrowRight size={17}/></button>{authMessage&&<p className="form-message">{authMessage}</p>}<button type="button" className="back-link" onClick={()=>{setAuthMode(authMode==='login'?'signup':'login');setAuthMessage('')}}>{authMode==='login'?'Créer un compte':'J’ai déjà un compte'}</button></form>}</div>}
      {drawer==='admin'&&<div className="drawer-content admin-content">{!isAdmin?<p>Accès réservé au vendeur.</p>:<><div className="admin-tabs"><button className={adminTab==='overview'?'selected':''} onClick={()=>setAdminTab('overview')}><LayoutDashboard/> Vue d’ensemble</button><button className={adminTab==='products'?'selected':''} onClick={()=>{setAdminTab('products');startNewProduct()}}><Box/> Produits</button><button className={adminTab==='orders'?'selected':''} onClick={()=>setAdminTab('orders')}><ClipboardList/> Commandes</button></div>
        {adminTab==='overview'&&<><div className="admin-welcome"><span className="eyebrow">ESPACE VENDEUR</span><h3>Bonjour,<br/><em>prêt à vendre ?</em></h3><p>Voici l’activité de ta boutique.</p></div><div className="admin-stats"><div><span>Articles actifs</span><b>{products.length}</b></div><div><span>Commandes</span><b>{orders.length}</b></div><div><span>À traiter</span><b>{orders.filter(o=>!['delivered','cancelled'].includes(o.status)).length}</b></div></div><button className="button button-dark full" onClick={()=>setAdminTab('products')}>Gérer les produits <ArrowRight size={17}/></button></>}
        {adminTab==='products'&&<><form className="product-edit-form" onSubmit={saveProduct}><h3>{editing?'Modifier l’article':'Ajouter un article'}</h3><label>Nom<input required value={productForm.name} onChange={e=>setProductForm({...productForm,name:e.target.value})}/></label><label>Description<textarea value={productForm.description} onChange={e=>setProductForm({...productForm,description:e.target.value})}/></label><div className="form-grid"><label>Catégorie<input value={productForm.category} placeholder="Ex. vêtements, chaussures, accessoires…" onChange={e=>setProductForm({...productForm,category:e.target.value})}/></label><label>Prix (€)<input type="number" min="0" step=".01" required value={productForm.price} onChange={e=>setProductForm({...productForm,price:e.target.value})}/></label><label>Ancien prix (€)<input type="number" min="0" step=".01" value={productForm.compare_at_price} onChange={e=>setProductForm({...productForm,compare_at_price:e.target.value})}/></label><label>Stock<input type="number" min="0" required value={productForm.stock} onChange={e=>setProductForm({...productForm,stock:e.target.value})}/></label></div><label className="image-upload-label">Photo du produit<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const file=e.target.files?.[0]??null;if(file&&file.size>5*1024*1024){setNotice('La photo doit faire 5 Mo maximum.');e.target.value='';return}setProductImageFile(file)}}/><small>Choisis une photo depuis ton téléphone ou ton ordinateur (JPG, PNG ou WEBP · 5 Mo max).</small></label>{productImageFile&&<p className="selected-image">Photo sélectionnée : {productImageFile.name}</p>}{!productImageFile&&productForm.image_url&&<div className="image-upload-preview"><img src={productForm.image_url} alt="Photo actuelle du produit"/><span>Photo actuelle — sélectionne un nouveau fichier pour la remplacer.</span></div>}<label className="check-label"><input type="checkbox" checked={productForm.featured} onChange={e=>setProductForm({...productForm,featured:e.target.checked})}/> Mettre en avant</label><button className="button button-dark full" type="submit" disabled={uploadingImage}>{uploadingImage?'Envoi de la photo…':<><Check size={16}/> Enregistrer l’article</>}</button></form><div className="admin-product-list"><h3>Catalogue ({products.length})</h3>{products.map(p=><div className="admin-product" key={p.id}><img src={p.image_url||''} alt=""/><div><b>{p.name}</b><small>{money(p.price)} · Stock : {p.stock}</small></div><button onClick={()=>editProduct(p)}><Pencil size={15}/></button><button onClick={()=>void deleteProduct(p.id)}><Trash2 size={15}/></button></div>)}</div></>}
        {adminTab==='orders'&&<div className="admin-order-list"><h3>Commandes clients</h3>{orders.length===0?<p className="muted">Aucune commande reçue.</p>:orders.map(o=><div className="admin-order" key={o.id}><div><b>#{o.id.slice(0,8).toUpperCase()}</b><span>{money(o.total)} · {new Date(o.created_at).toLocaleDateString('fr-FR')}</span></div><select value={o.status} onChange={e=>void updateOrder(o.id,e.target.value)}>{Object.entries(statusLabels).map(([v,l])=><option value={v} key={v}>{l}</option>)}</select><small>{o.shipping_address?.recipient_name} · {o.shipping_address?.city}, {o.shipping_address?.country}</small></div>)}</div>}
      </>}</div>}
    </aside></div>}
    <div className="floating-help"><Mail size={15}/><a href="mailto:admin_shop@gmail.com">Une question ?</a></div>
    <div className="backend-indicator" title={backendReady?'Base connectée':'Mode aperçu'}><span className={backendReady?'online':'offline'}/>{backendReady?'Boutique connectée':'Mode aperçu'}</div>
  </div>
}
