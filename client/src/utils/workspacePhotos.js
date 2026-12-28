const STORE = 'photos';

async function photoStore(mode, operation) {
  const database = await new Promise((resolve, reject) => {
    const request = indexedDB.open('pocketly-appearance', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'key' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('Không thể mở kho ảnh trên trình duyệt này.'));
  });
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const request = operation(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(new Error('Không lưu được ảnh. Hãy kiểm tra dung lượng trống của trình duyệt.'));
      transaction.onabort = () => reject(new Error('Lưu ảnh bị gián đoạn. Bạn thử lại nhé.'));
    });
  } finally {
    database.close();
  }
}

export const loadWorkspacePhotos = () => photoStore('readonly', store => store.getAll());
export const saveWorkspacePhoto = photo => photoStore('readwrite', store => store.add(photo));
export const deleteWorkspacePhoto = (key, builtIn) => photoStore('readwrite', store =>
  builtIn ? store.put({ key, hidden: true }) : store.delete(key)
);

export function loadPhoto(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const timer = setTimeout(() => {
      image.onload = image.onerror = null;
      image.src = '';
      reject(new Error('Ảnh tải quá lâu. Bạn kiểm tra đường dẫn hoặc thử ảnh khác nhé.'));
    }, 10000);
    image.onload = () => {
      clearTimeout(timer);
      resolve(image);
    };
    image.onerror = () => {
      clearTimeout(timer);
      reject(new Error('Không đọc được ảnh. Hãy chọn ảnh hợp lệ hoặc URL trực tiếp đến ảnh.'));
    };
    image.src = src;
  });
}

export function photoUrlFromInput(value) {
  let url;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error('Bạn nhập URL đầy đủ bắt đầu bằng https:// hoặc http:// nhé.');
  }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Chỉ hỗ trợ URL ảnh http:// hoặc https://.');
  }
  if (location.protocol === 'https:' && url.protocol === 'http:') {
    throw new Error('Bạn dùng URL ảnh https:// để tải ảnh trên kết nối an toàn nhé.');
  }
  return url.href;
}

export async function photoFromFile(file) {
  if (!file || !['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'].includes(file.type)) {
    throw new Error('Bạn chọn ảnh JPG, PNG, WebP, AVIF hoặc GIF nhé.');
  }
  if (file.size > 10 * 1024 * 1024) throw new Error('Ảnh cần nhỏ hơn hoặc bằng 10 MB.');
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await loadPhoto(objectUrl);
    const ratio = Math.min(1, 2048 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Trình duyệt chưa hỗ trợ xử lý ảnh này.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/webp', 0.85);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
