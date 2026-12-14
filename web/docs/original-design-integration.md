# Giao diện gốc DaNang Digital Map

Nguồn: `D:/start_up/project_cu/DaNang-Digital-Map`.

## Đường dẫn

- `/`: Home giới thiệu nền tảng, lấy từ `ocop-go---danang-digital-map/src/App.tsx`.
- `/map/`: bản đồ Place Search / Product Search, lấy từ `frontend/src`.
- `/tours`, `/trip/new`, `/trip/plan`: giao diện và luồng lịch trình hiện có.
- `/explore`, `/places/:poiId`, đăng nhập, Admin, Partner giữ các route hiện có.

## Tổ chức

`src/features/original-home` và `src/features/original-map` giữ component, CSS và cấu trúc gốc. Các trang này được build thành hai HTML entry độc lập (`original-home.html`, `digital-map.html`) và hiển thị cùng origin trong `OriginalDesignPage`. Việc cách ly document giúp CSS reset, font, biến màu và style toàn cục của bản cũ không làm thay đổi trang quản trị, đăng nhập hoặc lịch trình hiện có. Không yêu cầu server frontend thứ hai hoặc backend Node cũ.

`src/features/original-integration/api/compatibilityFetch.ts` ánh xạ hợp đồng dữ liệu cũ sang API Spring hiện tại. Chỉ các service được nhập từ dự án cũ dùng adapter này; không ghi đè fetch toàn cục. Axios và cơ chế token của dự án hiện tại tiếp tục được dùng.

- Place Search: ghép hai truy vấn theo lô `/pois` và `/pois/map`; chỉ hiển thị địa điểm đã có tọa độ. Ghim sử dụng metadata danh mục từ kết quả, không tải chi tiết từng ghim.
- Product Search: `/discovery/groups`, tương ứng `product_types` trong bản cũ; chi tiết nhóm và nhà sản xuất được lọc theo `typeId`.
- Chi tiết địa điểm: `/pois/{id}` và `/discovery/places/{id}/content`.
- Sản phẩm tại địa điểm: `/pois/{id}/products`; không tự tạo tồn kho, giá hoặc chứng nhận.
- Chỉ đường: POST `/pois/directions`, dùng đúng khoảng cách, thời gian từ backend. Thanh phương tiện chỉ hiện các loại API hỗ trợ: ô tô, xe máy, đi bộ; kiểm tra riêng từng tuyến và ẩn phương tiện chỉ khi xác nhận không có tuyến.
- Bản đồ tải ghim theo viewport khi camera idle, có debounce và hủy yêu cầu cũ; thay cơ chế tile của backend Node cũ.

Không thay đổi schema hoặc nhập thêm dữ liệu. Nội dung/ảnh/giá/chứng nhận chưa có trong database tiếp tục để thiếu. Theo yêu cầu đồng nhất giao diện, Home, bản đồ, đăng nhập, quản trị và lịch trình đều dùng Inter, được bundle từ `@fontsource-variable/inter`; không còn phụ thuộc font UTM thiếu trong bộ nguồn cũ.

## Kiểm tra

`npm run build` kiểm tra TypeScript của ứng dụng hiện tại lẫn nguồn gốc (`tsconfig.original.json`) trước khi build cả ba HTML entry. ESLint tiếp tục áp dụng cho ứng dụng và adapter mới; các component nhập nguyên từ bản cũ giữ quy ước lint gốc. `npm run test` có thêm kiểm thử cho ánh xạ dữ liệu, vùng tìm kiếm, mở rộng bán kính và bộ lọc nhà sản xuất.

Production hosting cần SPA fallback về `index.html` cho `/map/*` và các route React; hai entry `original-home.html` và `digital-map.html` cùng thư mục `assets/` được phục vụ như file tĩnh từ `dist`.

## Địa điểm yêu thích

Hàng thao tác chi tiết có nút tim để thêm/bỏ yêu thích qua API `/me/favorite-pois/{id}`. Nút "Địa điểm yêu thích" trên bản đồ mở danh sách có phân trang và cho phép mở lại địa điểm. Chỉ cập nhật trạng thái tim sau khi backend xác nhận, khóa nút trong lúc lưu, hiển thị thông báo tiếng Việt khi có lỗi. Khách chưa đăng nhập được chuyển đến đăng nhập và quay lại `/map/?poi=...`; trạng thái yêu thích được lưu theo tài khoản. `QueryClientProvider` trong document bản đồ dùng cơ chế token/refresh hiện có trước khi gọi API tài khoản.

## Tìm địa chỉ ngoài database

API public `GET /api/v1/search/places?keyword=...&lat=...&lng=...&limit=8` ưu tiên POI đang hoạt động/đã xuất bản/có tọa độ trong PostgreSQL. Nếu không có kết quả phù hợp, backend gọi Map4D Autosuggest; API key chỉ đọc từ cấu hình backend hiện có. Kết quả có nguồn DATABASE/MAP4D, tên, địa chỉ và tọa độ; kết quả trùng hoặc không có tọa độ hợp lệ bị loại bỏ. Cache Redis 30 giây và debounce/cancel ở frontend giảm truy vấn lặp.

Ô điểm đi, điểm đến, điểm dừng và tìm địa điểm trong bản đồ chính đều dùng cơ chế dự phòng này. Địa chỉ Map4D dùng tọa độ trực tiếp để tính đường, không giả thành UUID database, không tự tạo bản ghi mới hoặc cho gọi API yêu thích theo UUID. Khi mở chỉ đường từ một địa điểm ngoài database, màn chỉ đường giữ tên/địa chỉ/tọa độ trong URL; lịch sử gần đây lưu kèm tọa độ để dùng lại.

Sau khi cập nhật code, chạy lại backend để nạp controller/service mới, rồi chạy frontend và tải lại trình duyệt. Không cần thêm key mới nếu key Map4D hiện tại có quyền Autosuggest.
