# Family Care — Web Super Admin

Trang quản trị **Super Admin** cho ứng dụng Android **Family Care**, sử dụng HTML5, Tailwind CSS (CDN), Chart.js (CDN) và Vanilla JS (ES Modules) kết nối trực tiếp với Firebase Auth & Cloud Firestore (tối ưu cho gói Firebase Spark).

## 1. Cấu hình Firebase
1. Mở file `js/firebase-config.js`.
2. Thay thế các giá trị trong `firebaseConfig` bằng thông tin Project từ **Firebase Console -> Project Settings -> General -> Your apps**.
3. Đảm bảo tài khoản đăng nhập đã được tạo trên **Firebase Authentication** (Email/Password) và có document tương ứng trong Firestore tại `superAdmins/{uid}`.

## 2. Chạy ứng dụng ở Local (tránh lỗi CORS của ES Modules)
Trình duyệt chặn `<script type="module">` nếu mở trực tiếp bằng giao thức `file://`. Hãy chạy qua một HTTP server local:

### Cách 1: Dùng Python
```bash
cd family-care-super-admin
python3 -m http.server 5500
```
Sau đó mở trình duyệt tại: `http://localhost:5500`

### Cách 2: Dùng VS Code Live Server
1. Cài extension **Live Server** trên VS Code.
2. Mở thư mục `family-care-super-admin`, chuột phải vào `index.html` và chọn **Open with Live Server**.
