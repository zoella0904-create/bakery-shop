import React, { useState, useEffect } from 'react';
import { ShoppingCart, Plus, Trash2, Copy, Check, Store, User, ArrowLeft, ArrowRight, ClipboardList, Package, X, Settings, Image as ImageIcon, CreditCard, Truck, Search, Loader } from 'lucide-react';
import { initializeApp } from "firebase/app";
import { getAuth, signInAnonymously, onAuthStateChanged, signInWithCustomToken } from "firebase/auth";
import { getFirestore, collection, addDoc, onSnapshot, doc, updateDoc, deleteDoc, setDoc, writeBatch } from "firebase/firestore";

// --- Firebase 初始化 ---
let app, auth, db;
const appId = 'grandma-bakery-shop'; 

try {
  // 您的 Firebase 設定
  const firebaseConfig = {
    apiKey: "AIzaSyDdfST5zNdBYs09fZvGe9q3Pu88EbTZxoY",
    authDomain: "meimabaking-18ebb.firebaseapp.com",
    projectId: "meimabaking-18ebb",
    storageBucket: "meimabaking-18ebb.firebasestorage.app",
    messagingSenderId: "662119875498",
    appId: "1:662119875498:web:77f0e71e1902ef7af621d3",
    measurementId: "G-VB59NC75ZP"
  };

  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
} catch (error) {
  console.error("Firebase 初始化失敗:", error);
}

// 初始預設商品資料
const INITIAL_PRODUCTS = [
  {
    name: "阿嬤手作鳳梨酥 (10入)",
    price: 350,
    image: "https://images.unsplash.com/photo-1558961363-fa8fdf82db35?ixlib=rb-1.2.1&auto=format&fit=crop&w=800&q=80",
    description: "使用新鮮鳳梨熬煮內餡，外皮酥鬆不黏牙。",
    order: 0
  },
  {
    name: "古早味核桃酥 (罐裝)",
    price: 200,
    image: "https://images.unsplash.com/photo-1618160702438-9602ab67a51d?ixlib=rb-1.2.1&auto=format&fit=crop&w=800&q=80",
    description: "香氣濃郁，每一口都吃得到滿滿核桃。",
    order: 1
  },
  {
    name: "手工黑糖糕",
    price: 150,
    image: "https://images.unsplash.com/photo-1576618148400-f54bed99fcf8?ixlib=rb-1.2.1&auto=format&fit=crop&w=800&q=80",
    description: "Q彈口感，純黑糖製作，不甜不膩。",
    order: 2
  }
];

const BANK_INFO = {
  bankName: "合作金庫 (006)",
  accountName: "陳黃梅",
  accountNumber: "3421872722447"
};

// 通用對話框元件
const DialogModal = ({ isOpen, type, message, onConfirm, onClose }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[70] p-4 backdrop-blur-sm animate-fade-in">
      <div className="bg-white p-6 rounded-lg shadow-2xl max-w-sm w-full border-t-4 border-orange-500 transform transition-all scale-100">
        <div className="flex items-center gap-3 mb-4">
          {type === 'confirm' ? (
            <div className="bg-red-100 p-2 rounded-full text-red-500"><Trash2 size={24} /></div>
          ) : (
            <div className="bg-blue-100 p-2 rounded-full text-blue-500"><Check size={24} /></div>
          )}
          <h3 className="font-bold text-xl text-gray-800">{type === 'confirm' ? '確認刪除' : '系統提示'}</h3>
        </div>
        <p className="text-gray-600 mb-6 leading-relaxed">{message}</p>
        <div className="flex justify-end gap-3">
          {type === 'confirm' && (
            <button onClick={onClose} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition font-medium">取消</button>
          )}
          <button 
            onClick={() => { if(onConfirm) onConfirm(); onClose(); }} 
            className={`px-5 py-2 text-white rounded-lg shadow-md transition transform active:scale-95 font-medium ${type === 'confirm' ? 'bg-red-500 hover:bg-red-600' : 'bg-orange-500 hover:bg-orange-600'}`}
          >
            {type === 'confirm' ? '確認刪除' : '知道了'}
          </button>
        </div>
      </div>
    </div>
  );
};

const App = () => {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [adminTab, setAdminTab] = useState('orders');
  
  const [products, setProducts] = useState([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);

  const [orders, setOrders] = useState([]);
  const [cart, setCart] = useState([]);
  const [view, setView] = useState('shop');
  const [storeSettings, setStoreSettings] = useState({ logo: '', storeName: '黃梅阿嬤愛烘焙' });
  
  // 新增 storeType: '7-11' 或 '全家'
  const [customerInfo, setCustomerInfo] = useState({ name: '', phone: '', storeType: '7-11', storeName: '', last5Digits: '' });
  
  const [copied, setCopied] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const [searchPhone, setSearchPhone] = useState('');
  const [searchResult, setSearchResult] = useState(null);

  const [dialog, setDialog] = useState({ isOpen: false, type: 'alert', message: '', onConfirm: null });
  const showAlert = (message) => setDialog({ isOpen: true, type: 'alert', message, onConfirm: null });
  const showConfirm = (message, onConfirm) => setDialog({ isOpen: true, type: 'confirm', message, onConfirm });
  const closeDialog = () => setDialog({ ...dialog, isOpen: false });

  useEffect(() => {
    if (!auth) {
        setIsLoadingProducts(false);
        return;
    }
    const initAuth = async () => {
       try {
         await signInAnonymously(auth);
       } catch (e) {
         console.error("登入失敗", e);
       }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, setUser);
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user || !db) return;
    setIsLoadingProducts(true);
    const productsRef = collection(db, 'artifacts', appId, 'public', 'data', 'products');
    const unsubscribe = onSnapshot(productsRef, (snapshot) => {
      const loadedProducts = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
      
      if (loadedProducts.length > 0) {
         loadedProducts.sort((a, b) => (a.order || 0) - (b.order || 0));
         setProducts(loadedProducts);
      } else {
         if (!sessionStorage.getItem('initData_v2')) {
            INITIAL_PRODUCTS.forEach(p => addDoc(productsRef, { ...p, createdAt: Date.now() }));
            sessionStorage.setItem('initData_v2', 'true');
         } else {
            setProducts([]);
         }
      }
      setIsLoadingProducts(false);
    }, (error) => {
        console.error("Fetch products failed", error);
        setIsLoadingProducts(false);
    });
    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (!user || !db) return;
    const ordersRef = collection(db, 'artifacts', appId, 'public', 'data', 'orders');
    const unsubscribe = onSnapshot(ordersRef, (snapshot) => {
      const loadedOrders = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
      loadedOrders.sort((a, b) => b.timestamp - a.timestamp);
      setOrders(loadedOrders);
    });
    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (!user || !db) return;
    const settingsRef = doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'general');
    const unsubscribe = onSnapshot(settingsRef, (doc) => {
      if (doc.exists()) setStoreSettings(doc.data());
    });
    return () => unsubscribe();
  }, [user]);

  const [newProduct, setNewProduct] = useState({ name: '', price: '', image: '', description: '' });

  const handleImageUpload = (e, callback) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        const MAX_SIZE = 1024;
        if (width > height) { if (width > MAX_SIZE) { height *= MAX_SIZE / width; width = MAX_SIZE; } } 
        else { if (height > MAX_SIZE) { width *= MAX_SIZE / height; height = MAX_SIZE; } }
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
        callback(dataUrl);
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleProductImageUpload = (e) => handleImageUpload(e, (result) => setNewProduct({ ...newProduct, image: result }));
  const handleLogoUpload = (e) => handleImageUpload(e, async (result) => {
    if (!db) return showAlert("資料庫未連線");
    await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'general'), { ...storeSettings, logo: result }, { merge: true });
    showAlert("Logo 更新成功！");
  });
  
  const handleRemoveLogo = async () => {
    if (!db) return;
    showConfirm("確定要移除 Logo 變回文字嗎？", async () => {
      await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'general'), { ...storeSettings, logo: '' }, { merge: true });
    });
  };

  const handleAddProduct = async () => {
    if (!newProduct.name || !newProduct.price) return showAlert("請輸入商品名稱與價格");
    if (!db) return showAlert("資料庫未連線，無法儲存");
    const productImage = newProduct.image || "https://images.unsplash.com/photo-1558961363-fa8fdf82db35?ixlib=rb-1.2.1&auto=format&fit=crop&w=800&q=80";
    try {
      const nextOrder = products.length > 0 ? (products[products.length - 1].order || 0) + 1 : 0;
      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'products'), {
        name: newProduct.name, price: Number(newProduct.price), image: productImage, description: newProduct.description, order: nextOrder, createdAt: Date.now()
      });
      setNewProduct({ name: '', price: '', image: '', description: '' });
      showAlert("商品新增成功！");
    } catch (e) { console.error(e); showAlert("新增失敗"); }
  };

  const handleDeleteProduct = (id) => {
    if (!db) return;
    showConfirm("確定要刪除這個商品嗎？此動作無法復原。", async () => {
      try {
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'products', id));
      } catch (error) {
        console.error("Delete error:", error);
        showAlert("刪除失敗，請檢查網路");
      }
    });
  };

  const handleMoveProduct = async (index, direction) => {
    const newProducts = [...products];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex >= 0 && targetIndex < newProducts.length) {
        [newProducts[index], newProducts[targetIndex]] = [newProducts[targetIndex], newProducts[index]];
        setProducts(newProducts);
        
        if (db) {
            const batch = writeBatch(db);
            newProducts.forEach((p, idx) => {
              if (p.id) {
                  const ref = doc(db, 'artifacts', appId, 'public', 'data', 'products', p.id);
                  batch.update(ref, { order: idx });
              }
            });
            try { await batch.commit(); } catch (error) { console.error("Reorder failed", error); }
        }
    }
  };

  const handleToggleOrderStatus = async (orderId, currentStatus) => {
    if (!db) return;
    const newStatus = currentStatus === 'new' ? 'completed' : 'new';
    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'orders', orderId), { status: newStatus });
  };

  const handleDeleteOrder = (orderId) => {
    if (!db) return;
    showConfirm("確定要刪除此訂單記錄嗎？", async () => {
      await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'orders', orderId));
    });
  };

  const addToCart = (product) => {
    setCart(prev => {
      const productId = product.id || product.name; 
      const existing = prev.find(item => (item.id || item.name) === productId);
      return existing ? prev.map(item => (item.id || item.name) === productId ? { ...item, quantity: item.quantity + 1 } : item) : [...prev, { ...product, id: productId, quantity: 1 }];
    });
  };

  const removeFromCart = (id) => setCart(prev => prev.filter(item => (item.id || item.name) !== id));
  
  const updateQuantity = (id, change) => {
    setCart(prev => prev.map(item => {
      if ((item.id || item.name) === id) {
        const newQty = item.quantity + change;
        return newQty > 0 ? { ...item, quantity: newQty } : item;
      }
      return item;
    }));
  };

  const cartSubtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const calculateShipping = (subtotal) => {
    if (subtotal >= 1000) return 0;
    if (subtotal >= 500) return 69;
    return 129;
  };
  const shippingFee = calculateShipping(cartSubtotal);
  const finalTotal = cartSubtotal + shippingFee;
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const copyToClipboard = () => {
    navigator.clipboard.writeText(BANK_INFO.accountNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCheckoutSubmit = async (e) => {
    e.preventDefault();
    if (!customerInfo.last5Digits) return showAlert("請填寫匯款帳號後五碼以利對帳喔！");
    if (!db) { showAlert("目前為預覽模式，訂單不會儲存。"); setView('success'); setCart([]); return; }
    setIsSubmitting(true);
    try {
      const orderData = { customer: customerInfo, items: cart, subtotal: cartSubtotal, shipping: shippingFee, total: finalTotal, timestamp: Date.now(), status: 'new', orderId: `ORD-${Date.now().toString().slice(-6)}` };
      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'orders'), orderData);
      setView('success'); setCart([]);
    } catch (error) { console.error(error); showAlert("訂單送出失敗"); } finally { setIsSubmitting(false); }
  };

  const handleSearchOrder = () => {
    if (!searchPhone) return showAlert("請輸入手機號碼");
    const results = orders.filter(order => order.customer && order.customer.phone === searchPhone);
    setSearchResult(results);
  };

  const toggleAdmin = () => { if (isAdmin) setIsAdmin(false); else { setShowLoginModal(true); setLoginError(''); setPasswordInput(''); } };
  const handleLoginSubmit = (e) => { e.preventDefault(); if (passwordInput === "zoe2003920904") { setIsAdmin(true); setShowLoginModal(false); setPasswordInput(''); setLoginError(''); } else { setLoginError('密碼錯誤，請重試'); } };

  const renderHeader = () => (
    <header className="bg-orange-500 text-white p-4 sticky top-0 z-50 shadow-md">
      <div className="container mx-auto flex justify-between items-center">
        <div className="flex items-center gap-2 cursor-pointer flex-shrink-0" onClick={() => setView('shop')}>
          {storeSettings.logo ? <img src={storeSettings.logo} alt="Store Logo" className="h-8 md:h-10 w-auto object-contain rounded flex-shrink-0" /> : <div className="bg-white p-1 rounded-full text-orange-500 flex-shrink-0"><Store size={20} /></div>}
          <h1 className="text-lg md:text-xl font-bold tracking-wider truncate max-w-[150px] md:max-w-none">{storeSettings.storeName}</h1>
        </div>
        <div className="flex items-center gap-2 md:gap-4 flex-shrink-0">
          {!isAdmin && (
            <>
              <button onClick={() => setView('check-order')} className="flex items-center gap-1 text-xs md:text-sm bg-orange-600 hover:bg-orange-700 px-3 py-1.5 rounded transition">
                <Search size={16} /> <span className="hidden md:inline">查訂單</span>
              </button>
              <button onClick={() => setView('cart')} className="relative p-2 hover:bg-orange-600 rounded-full transition"><ShoppingCart size={24} />{cartCount > 0 && <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-bold w-5 h-5 flex items-center justify-center rounded-full">{cartCount}</span>}</button>
            </>
          )}
          <button onClick={toggleAdmin} className={`text-xs px-2 py-1.5 md:px-3 rounded border font-medium ${isAdmin ? 'bg-white text-orange-600 border-white' : 'border-orange-300 text-orange-50 hover:bg-orange-600'}`}>{isAdmin ? '管理員' : '店長登入'}</button>
        </div>
      </div>
    </header>
  );

  const renderCheckOrderView = () => (
    <div className="container mx-auto p-4 max-w-lg pb-20">
      <button onClick={() => setView('shop')} className="mb-4 text-gray-500 flex items-center gap-1 hover:text-orange-500 transition"><ArrowLeft size={20} /> 返回商店</button>
      <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
        <h2 className="text-2xl font-bold mb-4 text-center text-gray-800 flex items-center justify-center gap-2"><Search size={24} className="text-orange-500" /> 查詢訂單進度</h2>
        <div className="flex gap-2">
          <input type="tel" placeholder="請輸入訂購時的手機號碼" className="flex-1 p-3 border rounded-lg focus:ring-2 focus:ring-orange-500 outline-none" value={searchPhone} onChange={(e) => setSearchPhone(e.target.value)} />
          <button onClick={handleSearchOrder} className="bg-orange-500 text-white px-6 rounded-lg font-bold hover:bg-orange-600 transition">查詢</button>
        </div>
      </div>
      {searchResult !== null && (
        <div className="space-y-4 animate-fade-in">
          {searchResult.length === 0 ? (
            <div className="text-center py-8 text-gray-500 bg-white rounded-lg shadow"><p>找不到此號碼的訂單紀錄耶 🤔</p><p className="text-sm mt-2">請確認手機號碼是否輸入正確喔！</p></div>
          ) : (
            searchResult.map(order => (
              <div key={order.id} className="bg-white rounded-xl shadow-md overflow-hidden border border-gray-100">
                <div className={`p-3 text-white flex justify-between items-center ${order.status === 'completed' ? 'bg-green-500' : 'bg-orange-400'}`}>
                  <span className="font-bold flex items-center gap-2">{order.status === 'completed' ? <Truck size={18} /> : <Store size={18} />}{order.status === 'completed' ? '已出貨' : '阿嬤準備中'}</span>
                  <span className="text-sm opacity-90">{new Date(order.timestamp).toLocaleDateString()}</span>
                </div>
                <div className="p-4">
                  <div className="mb-3 text-sm text-gray-600">
                    <p>訂單編號：#{order.orderId || order.id.slice(0,6)}</p>
                    {/* 顯示超商類別與門市 */}
                    <p>取貨門市：[{order.customer.storeType || '7-11'}] {order.customer.storeName}</p>
                  </div>
                  <div className="border-t border-b border-gray-100 py-2 my-2"><ul className="text-sm space-y-1">{order.items.map((item, idx) => (<li key={idx} className="flex justify-between"><span>{item.name} x {item.quantity}</span><span className="text-gray-500">${item.price * item.quantity}</span></li>))}</ul></div>
                  <div className="flex justify-between items-center mt-2"><span className="text-sm text-gray-500">運費: ${order.shipping || 0}</span><span className="text-lg font-bold text-orange-600">總計: ${order.total}</span></div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );

  const renderShopView = () => (
    <div className="container mx-auto p-4 pb-20">
      {isAdmin && (
        <div className="bg-white rounded-xl shadow-lg mb-8 overflow-hidden border border-orange-200">
          <div className="bg-orange-100 p-4 border-b border-orange-200 flex justify-between items-center overflow-x-auto">
             <h3 className="font-bold text-lg text-orange-800 flex items-center gap-2 shrink-0 mr-4 whitespace-nowrap"><User size={20} /> 店長後台</h3>
            <div className="flex bg-white rounded-lg p-1 shrink-0">
              <button onClick={() => setAdminTab('orders')} className={`px-3 py-1.5 rounded-md text-sm font-medium transition flex items-center gap-1 whitespace-nowrap ${adminTab === 'orders' ? 'bg-orange-500 text-white shadow' : 'text-gray-600 hover:bg-gray-100'}`}><ClipboardList size={16} /> 訂單</button>
              <button onClick={() => setAdminTab('products')} className={`px-3 py-1.5 rounded-md text-sm font-medium transition flex items-center gap-1 whitespace-nowrap ${adminTab === 'products' ? 'bg-orange-500 text-white shadow' : 'text-gray-600 hover:bg-gray-100'}`}><Package size={16} /> 商品</button>
              <button onClick={() => setAdminTab('settings')} className={`px-3 py-1.5 rounded-md text-sm font-medium transition flex items-center gap-1 whitespace-nowrap ${adminTab === 'settings' ? 'bg-orange-500 text-white shadow' : 'text-gray-600 hover:bg-gray-100'}`}><Settings size={16} /> 設定</button>
            </div>
          </div>
          <div className="p-4">
            {adminTab === 'orders' && (
              <div className="space-y-4">
                 {orders.length === 0 ? <p className="text-gray-500 text-center py-8">目前還沒有訂單喔！</p> : orders.map(order => (
                     <div key={order.id} className={`border rounded-lg p-4 ${order.status === 'new' ? 'bg-white border-orange-200 shadow-sm' : 'bg-gray-50 border-gray-200 opacity-75'}`}>
                       <div className="flex flex-col md:flex-row justify-between items-start mb-3 gap-2">
                         <div><div className="flex items-center gap-2 mb-1"><span className={`px-2 py-0.5 text-xs rounded-full font-bold ${order.status === 'new' ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'}`}>{order.status === 'new' ? '未處理' : '已完成'}</span><span className="text-sm text-gray-500">{new Date(order.timestamp).toLocaleString()}</span></div><h4 className="font-bold text-lg text-gray-800">{order.customer.name} <span className="text-sm font-normal text-gray-600">({order.customer.phone})</span></h4></div>
                         <div className="text-left md:text-right w-full md:w-auto mt-2 md:mt-0 bg-gray-50 md:bg-transparent p-2 md:p-0 rounded"><span className="block font-bold text-xl text-orange-600">${order.total}</span><span className="text-sm text-gray-500">(含運 ${order.shipping || 0})<br/>後五碼: <b className="text-gray-800">{order.customer.last5Digits}</b></span></div>
                       </div>
                       <div className="bg-orange-50/50 rounded p-3 mb-3 text-sm">
                         <div className="mb-2 text-gray-700">
                           <Store size={14} className="inline mr-1" /> 
                           {/* 顯示超商類別與門市 */}
                           門市：[{order.customer.storeType || '7-11'}] {order.customer.storeName}
                         </div>
                         <ul className="list-disc list-inside text-gray-600 space-y-1">{order.items.map((item, idx) => <li key={idx}>{item.name} x {item.quantity}</li>)}</ul></div>
                       <div className="flex gap-2 justify-end"><button onClick={() => handleDeleteOrder(order.id)} className="text-xs px-3 py-1.5 text-red-500 border border-red-200 rounded hover:bg-red-50">刪除訂單</button><button onClick={() => handleToggleOrderStatus(order.id, order.status)} className={`text-xs px-4 py-1.5 rounded text-white font-medium ${order.status === 'new' ? 'bg-green-600 hover:bg-green-700' : 'bg-gray-400 hover:bg-gray-500'}`}>{order.status === 'new' ? '標記為已出貨' : '標記為未處理'}</button></div>
                     </div>
                 ))}
              </div>
            )}
            {adminTab === 'products' && (
              <div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  <input placeholder="商品名稱" className="p-2 border rounded focus:ring-2 focus:ring-orange-500 outline-none" value={newProduct.name} onChange={e => setNewProduct({...newProduct, name: e.target.value})} />
                  <input placeholder="價格" type="number" className="p-2 border rounded focus:ring-2 focus:ring-orange-500 outline-none" value={newProduct.price} onChange={e => setNewProduct({...newProduct, price: e.target.value})} />
                  <div className="col-span-1 md:col-span-2 bg-gray-50 p-3 rounded border border-dashed border-gray-300">
                    <label className="block text-sm text-gray-600 mb-2 font-medium">上傳商品照片 (支援大圖自動壓縮)</label>
                    <div className="flex items-center gap-4"><input type="file" accept="image/*" onChange={handleProductImageUpload} className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-orange-100 file:text-orange-700 hover:file:bg-orange-200 cursor-pointer" />{newProduct.image && (<div className="relative w-16 h-16 shrink-0"><img src={newProduct.image} alt="Preview" className="w-full h-full object-cover rounded shadow-sm border" /><button onClick={() => setNewProduct({...newProduct, image: ''})} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-0.5 shadow hover:bg-red-600" title="移除照片"><X size={12} /></button></div>)}</div>
                  </div>
                  <input placeholder="商品描述" className="col-span-1 md:col-span-2 p-2 border rounded focus:ring-2 focus:ring-orange-500 outline-none" value={newProduct.description} onChange={e => setNewProduct({...newProduct, description: e.target.value})} />
                </div>
                <button onClick={handleAddProduct} className="bg-orange-600 text-white px-6 py-2 rounded-lg flex items-center gap-2 hover:bg-orange-700 w-full md:w-auto justify-center font-medium shadow"><Plus size={18} /> 新增商品</button>
              </div>
            )}
            {adminTab === 'settings' && (
              <div className="max-w-md mx-auto">
                 <h4 className="font-bold text-gray-800 mb-4 border-b pb-2">商店外觀設定</h4>
                 <div className="mb-6"><label className="block text-sm font-medium text-gray-700 mb-2">商店 Logo (將顯示於文字左側)</label><div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center bg-gray-50 hover:bg-gray-100 transition">{storeSettings.logo ? (<div className="flex flex-col items-center"><img src={storeSettings.logo} alt="Current Logo" className="h-20 object-contain mb-4 rounded shadow-sm" /><div className="flex gap-2"><label className="cursor-pointer bg-orange-500 text-white px-3 py-1.5 rounded text-sm hover:bg-orange-600 transition">更換圖片<input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} /></label><button onClick={handleRemoveLogo} className="bg-red-500 text-white px-3 py-1.5 rounded text-sm hover:bg-red-600 transition">移除 Logo</button></div></div>) : (<label className="cursor-pointer flex flex-col items-center justify-center h-full py-4"><ImageIcon size={32} className="text-gray-400 mb-2" /><span className="text-gray-600 font-medium">點擊上傳 Logo</span><input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} /></label>)}</div></div>
              </div>
            )}
          </div>
        </div>
      )}

      {!isAdmin && (
        <div className="bg-orange-100 border-l-4 border-orange-500 text-orange-900 p-4 mb-6 rounded-r shadow-sm animate-fade-in">
          <p className="font-medium text-lg mb-1">👋 金孫好！</p>
          <p className="text-sm md:text-base leading-relaxed">謝謝你喜歡阿嬤的料理，直接加入喜歡吃什麼，再到購物車結帳並填寫寄送資料，阿嬤就會收到了喔~<br/>謝謝金孫的支持，希望你們都能吃的開心。</p>
        </div>
      )}

      <h2 className="text-xl font-bold text-gray-800 mb-4 flex items-center gap-2"><Package size={24} className="text-orange-500" /> {isAdmin ? '目前架上商品 (可拖曳排序)' : '熱門商品'}</h2>

      {isLoadingProducts ? (
        <div className="flex justify-center py-12">
          <Loader className="animate-spin text-orange-500" size={48} />
        </div>
      ) : products.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-xl shadow border border-gray-100">
          <Package size={48} className="mx-auto text-gray-300 mb-2" />
          <p className="text-gray-500">目前沒有商品，請店長登入上架喔！</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((product, index) => (
            <div key={product.id || product.name} className="bg-white rounded-xl shadow-lg overflow-hidden flex flex-col hover:shadow-xl transition duration-300 relative group">
              <div className="aspect-square w-full overflow-hidden relative">
                <img src={product.image} alt={product.name} className="absolute top-0 left-0 w-full h-full object-cover transition duration-500" />
                {isAdmin && (
                  <div className="absolute top-0 left-0 right-0 p-3 flex justify-between items-start z-20 bg-gradient-to-b from-black/60 to-transparent">
                    <div className="flex gap-2">
                      <button onClick={(e) => { e.stopPropagation(); handleMoveProduct(index, 'up'); }} disabled={index === 0} className={`bg-white text-gray-800 p-2 rounded shadow hover:bg-orange-100 ${index === 0 ? 'opacity-50 cursor-not-allowed' : ''}`} title="向前移動"><ArrowLeft size={20} /></button>
                      <button onClick={(e) => { e.stopPropagation(); handleMoveProduct(index, 'down'); }} disabled={index === products.length - 1} className={`bg-white text-gray-800 p-2 rounded shadow hover:bg-orange-100 ${index === products.length - 1 ? 'opacity-50 cursor-not-allowed' : ''}`} title="向後移動"><ArrowRight size={20} /></button>
                    </div>
                    <button onClick={(e) => { e.stopPropagation(); handleDeleteProduct(product.id); }} className="bg-red-500 text-white p-2 rounded shadow hover:bg-red-600 border-2 border-white" title="刪除商品"><Trash2 size={20} /></button>
                  </div>
                )}
              </div>
              <div className="p-4 flex-1 flex flex-col">
                <h2 className="text-lg md:text-xl font-bold text-gray-800 mb-1">{product.name}</h2>
                <p className="text-gray-500 text-sm mb-3 flex-1">{product.description}</p>
                <div className="flex justify-between items-center mt-4 gap-2">
                  <span className="text-xl md:text-2xl font-bold text-orange-600 whitespace-nowrap flex-shrink-0">${product.price}</span>
                  {!isAdmin && <button onClick={() => addToCart(product)} className="bg-orange-500 text-white px-3 py-2 md:px-4 md:py-2 rounded-lg hover:bg-orange-600 active:scale-95 transition font-medium shadow whitespace-nowrap text-sm md:text-base flex-shrink-0"><span className="hidden md:inline">加入購物車</span><span className="md:hidden"><Plus size={16} className="inline mb-0.5" /> 加入</span></button>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderCartView = () => (
    <div className="container mx-auto p-4 max-w-2xl">
      <button onClick={() => setView('shop')} className="mb-4 text-gray-500 flex items-center gap-1 hover:text-orange-500 transition"><ArrowLeft size={20} /> 繼續購物</button>
      <h2 className="text-2xl font-bold mb-6 text-gray-800 border-b pb-2">購物車內容</h2>
      {cart.length === 0 ? <div className="text-center py-10 text-gray-500 bg-gray-50 rounded-lg"><ShoppingCart size={48} className="mx-auto mb-4 opacity-30" /><p>購物車是空的喔，快去選購吧！</p></div> : (
        <div className="bg-white rounded-lg shadow-sm border p-4">
          {cart.map(item => (
            <div key={item.id || item.name} className="flex flex-row justify-between items-center py-4 border-b last:border-0 gap-3">
              <div className="flex-1 min-w-0"><h3 className="font-bold text-base md:text-lg truncate">{item.name}</h3><p className="text-gray-500 text-sm">${item.price} / 個</p></div>
              <div className="flex items-center gap-2 flex-shrink-0"><button onClick={() => updateQuantity(item.id || item.name, -1)} className="w-7 h-7 md:w-8 md:h-8 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200">-</button><span className="w-6 text-center font-medium">{item.quantity}</span><button onClick={() => updateQuantity(item.id || item.name, 1)} className="w-7 h-7 md:w-8 md:h-8 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200">+</button></div>
              <div className="w-16 md:w-20 text-right font-bold text-orange-600 flex-shrink-0">${item.price * item.quantity}</div>
              <button onClick={() => removeFromCart(item.id || item.name)} className="text-gray-400 hover:text-red-500 transition flex-shrink-0"><Trash2 size={18} /></button>
            </div>
          ))}
          <div className="mt-4 pt-4 border-t space-y-2">
            <div className="flex justify-between items-center text-gray-600"><span>商品小計</span><span className="font-medium">${cartSubtotal}</span></div>
            <div className="flex justify-between items-center text-gray-600"><span className="flex items-center gap-1"><Truck size={16} /> 運費</span>{shippingFee === 0 ? <span className="text-green-600 font-bold">免運費</span> : <span className="font-medium">${shippingFee}</span>}</div>
            {cartSubtotal < 1000 && <div className="text-right text-xs text-orange-500 font-medium bg-orange-50 p-1 rounded inline-block ml-auto">{cartSubtotal < 500 ? `💡 再買 $${500 - cartSubtotal} 運費只要 $69` : `💡 再買 $${1000 - cartSubtotal} 享免運費`}</div>}
            <div className="flex justify-between items-center pt-2 border-t border-gray-100"><span className="text-gray-800 font-bold">總金額</span><span className="text-3xl font-bold text-orange-600">${finalTotal}</span></div>
          </div>
          <button onClick={() => setView('checkout')} className="w-full mt-6 bg-orange-600 text-white py-3 rounded-xl font-bold text-lg hover:bg-orange-700 shadow-lg transition">前往填寫資料與匯款</button>
        </div>
      )}
    </div>
  );

  const renderCheckoutView = () => (
    <div className="container mx-auto p-4 max-w-lg">
      <button onClick={() => setView('cart')} className="mb-4 text-gray-500 flex items-center gap-1 hover:text-orange-500"><ArrowLeft size={20} /> 返回購物車</button>
      <div className="bg-white rounded-xl shadow-lg p-6">
        <h2 className="text-2xl font-bold mb-6 text-center text-gray-800">結帳與匯款資訊</h2>
        <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 mb-8 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 opacity-10"><CreditCard size={100} className="text-orange-500" /></div>
          <h3 className="font-bold text-orange-800 mb-4 flex items-center gap-2 relative z-10 text-lg border-b border-orange-200 pb-2"><Store size={20} /> 請匯款至以下帳戶</h3>
          <div className="mb-4 text-sm text-gray-600 bg-white/60 p-3 rounded relative z-10 space-y-1"><div className="flex justify-between"><span>商品小計：</span><span>${cartSubtotal}</span></div><div className="flex justify-between"><span>運費：</span><span>{shippingFee === 0 ? '免運' : `$${shippingFee}`}</span></div><div className="border-t border-gray-300 my-1"></div><div className="flex justify-between font-bold text-lg text-orange-700"><span>總金額：</span><span>${finalTotal}</span></div></div>
          <div className="space-y-3 relative z-10">
            <div className="flex justify-start items-center gap-4"><span className="text-gray-600 font-medium whitespace-nowrap min-w-[40px]">銀行</span><span className="font-bold text-lg text-gray-800">{BANK_INFO.bankName}</span></div>
            <div className="flex justify-start items-center gap-4"><span className="text-gray-600 font-medium whitespace-nowrap min-w-[40px]">戶名</span><span className="font-bold text-lg text-gray-800">{BANK_INFO.accountName}</span></div>
            <div className="pt-2 mt-2 border-t border-orange-200"><span className="block text-gray-600 font-medium mb-1 text-sm">匯款帳號 (點擊複製)</span><div className="flex justify-between items-center bg-white p-2 rounded border border-orange-300 shadow-sm cursor-pointer hover:bg-gray-50 transition group" onClick={copyToClipboard}><span className="font-mono font-bold text-xl tracking-wider text-orange-900 truncate pl-1">{BANK_INFO.accountNumber}</span><button type="button" className={`flex items-center gap-1 px-3 py-1.5 rounded text-xs font-bold transition whitespace-nowrap flex-shrink-0 ${copied ? 'bg-green-500 text-white' : 'bg-orange-100 text-orange-700 group-hover:bg-orange-200'}`}>{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? '已複製' : '複製'}</button></div></div>
          </div>
        </div>
        <form onSubmit={handleCheckoutSubmit} className="space-y-4">
          <div><label className="block text-sm font-medium text-gray-700 mb-1">真實姓名 <span className="text-red-500">*</span></label><input required type="text" className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500 outline-none" value={customerInfo.name} onChange={e => setCustomerInfo({...customerInfo, name: e.target.value})} placeholder="請輸入您的全名" /></div>
          <div><label className="block text-sm font-medium text-gray-700 mb-1">聯絡電話 <span className="text-red-500">*</span></label><input required type="tel" className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500 outline-none" value={customerInfo.phone} onChange={e => setCustomerInfo({...customerInfo, phone: e.target.value})} placeholder="09xx-xxx-xxx" /></div>
          
          {/* 新增：超商選擇按鈕 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">超商取貨門市 <span className="text-red-500">*</span></label>
            <div className="flex gap-4 mb-2 mt-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="radio" name="storeType" value="7-11" checked={customerInfo.storeType === '7-11'} onChange={e => setCustomerInfo({...customerInfo, storeType: e.target.value})} className="w-4 h-4 text-orange-500 focus:ring-orange-500" />
                <span className="text-gray-700 font-medium">7-11</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="radio" name="storeType" value="全家" checked={customerInfo.storeType === '全家'} onChange={e => setCustomerInfo({...customerInfo, storeType: e.target.value})} className="w-4 h-4 text-orange-500 focus:ring-orange-500" />
                <span className="text-gray-700 font-medium">全家</span>
              </label>
            </div>
            {/* 動態變更 Placeholder 與查詢連結 */}
            <input required type="text" className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500 outline-none" value={customerInfo.storeName} onChange={e => setCustomerInfo({...customerInfo, storeName: e.target.value})} placeholder={`請填寫${customerInfo.storeType}門市名稱 / 店號`} />
            <a href={customerInfo.storeType === '7-11' ? "https://emap.pcsc.com.tw/" : "https://fmec.famiport.com.tw/FP_Entrance/QueryShop"} target="_blank" rel="noreferrer" className="text-xs text-blue-500 underline mt-1 block">
              點此查詢 {customerInfo.storeType} 門市資料
            </a>
          </div>

          <div className="pt-4 border-t"><label className="block text-sm font-bold text-orange-800 mb-1">您的匯款帳號後五碼 <span className="text-red-500">*</span></label><input required type="text" maxLength={5} className="w-full p-3 border-2 border-orange-300 rounded focus:ring-2 focus:ring-orange-500 outline-none bg-orange-50 text-lg tracking-widest text-center" value={customerInfo.last5Digits} onChange={e => setCustomerInfo({...customerInfo, last5Digits: e.target.value})} placeholder="12345" /><p className="text-xs text-gray-500 mt-1 text-center">請務必填寫，以利阿嬤對帳出貨喔！</p></div>
          <button type="submit" disabled={isSubmitting} className={`w-full mt-6 bg-orange-600 text-white py-3 rounded-xl font-bold text-lg shadow-lg flex justify-center items-center gap-2 transition ${isSubmitting ? 'opacity-50 cursor-not-allowed' : 'hover:bg-orange-700'}`}>{isSubmitting ? '處理中...' : '確認送出訂單'}</button>
        </form>
      </div>
    </div>
  );

  const renderSuccessView = () => (
    <div className="container mx-auto p-4 max-w-lg text-center pt-12">
      <div className="bg-green-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6"><Check size={40} className="text-green-600" /></div>
      <h2 className="text-3xl font-bold text-gray-800 mb-2">訂單已成功送出！</h2>
      <p className="text-gray-600 mb-8">系統已收到您的資料，黃梅阿嬤會盡快對帳並製作。</p>
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-left mb-6">
        <h4 className="font-bold text-blue-800 mb-2">訂單摘要</h4>
        <p className="text-sm text-gray-700">收件人：{customerInfo.name}</p>
        {/* 成功頁面也顯示超商店型 */}
        <p className="text-sm text-gray-700">取貨門市：[{customerInfo.storeType}] {customerInfo.storeName}</p>
        <p className="text-sm text-gray-700">匯款後五碼：{customerInfo.last5Digits}</p>
        <p className="text-sm text-gray-700 mt-2 text-blue-600 text-center text-xs">(詳細內容已儲存至雲端)</p>
      </div>
      <button onClick={() => { setCustomerInfo({ name: '', phone: '', storeType: '7-11', storeName: '', last5Digits: '' }); setView('shop'); }} className="text-orange-500 font-bold hover:text-orange-700 underline">回到首頁繼續逛逛</button>
    </div>
  );

  return (
    <div className="min-h-screen bg-orange-50 font-sans relative">
      {renderHeader()}
      <main>
        {view === 'shop' && renderShopView()}
        {view === 'cart' && renderCartView()}
        {view === 'checkout' && renderCheckoutView()}
        {view === 'success' && renderSuccessView()}
        {view === 'check-order' && renderCheckOrderView()}
      </main>

      {showLoginModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60] backdrop-blur-sm">
          <div className="bg-white p-6 rounded-lg shadow-xl w-80 relative animate-fade-in-up">
            <button onClick={() => { setShowLoginModal(false); setPasswordInput(''); setLoginError(''); }} className="absolute top-2 right-2 text-gray-400 hover:text-gray-600 transition"><X size={20} /></button>
            <h3 className="text-xl font-bold mb-4 text-center text-gray-800 flex items-center justify-center gap-2"><User size={20} className="text-orange-500" /> 店長登入</h3>
            <form onSubmit={handleLoginSubmit}>
              <div className="mb-4">
                <input type="password" className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-orange-500 outline-none transition" placeholder="請輸入密碼" value={passwordInput} onChange={(e) => setPasswordInput(e.target.value)} autoFocus />
                {loginError && <p className="text-red-500 text-xs mt-1 font-medium">{loginError}</p>}
              </div>
              <button type="submit" className="w-full bg-orange-600 text-white py-2 rounded hover:bg-orange-700 transition font-medium shadow-sm active:scale-95">登入系統</button>
            </form>
          </div>
        </div>
      )}
      
      <DialogModal isOpen={dialog.isOpen} type={dialog.type} message={dialog.message} onConfirm={dialog.onConfirm} onClose={closeDialog} />
    </div>
  );
};

export default App;