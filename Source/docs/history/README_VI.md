# eBay Bulk Research Engine v2.2.1 — Gallery Folders

Chrome Extension standalone (Manifest V3), cập nhật từ v2.2.0. Giữ nguyên:
Collect Search (Newly Listed / Best Match / Both), gộp Item ID, IndexedDB, Fetch Metrics (Sold/Watchers/Cart/Listed UTC), Fetch All Pending/∞, Filter & Rank, Pause/Resume và Export.

## Tải ảnh không cần mở tab sản phẩm

- Trong bảng kết quả, **nút tải là icon ↓ ngay trước cột Giá**. Rê chuột để xem Item ID, số ảnh và trạng thái. Màu xanh lá: tải xong; vàng: Partial; đỏ: có lỗi; xanh dương: chưa tải.
- Bấm icon để tải từng listing, hoặc chọn phạm vi ở bảng **Gallery Downloader** rồi bấm **Tải ảnh theo bộ lọc**.
- Không dùng ZIP. Ảnh được lưu theo từng thư mục, ví dụ:

  Downloads/
    eBay-Galleries/
      123456789012/
        01.jpg
        02.jpg
        03.png
      123456789013/
        01.jpg

- Chrome tạo các thư mục con theo đường dẫn `filename` của Downloads API. Tên file được đánh số theo vị trí ảnh, đuôi file xác minh bằng chữ ký bytes (JPEG/PNG/WebP/GIF).
- Khi tải lại, ảnh có cùng tên được ghi đè để tránh bản sao `(1)`, `(2)`; ảnh cũ đã đổi đuôi hoặc không còn trong gallery có thể còn trong folder, cần xóa thủ công nếu muốn đồng bộ folder tuyệt đối.
- Nếu Chrome bật **Ask where to save each file**, trình duyệt có thể hỏi nơi lưu; hãy tắt tùy chọn đó nếu muốn tải không cần tương tác. Chrome cũng có thể hỏi quyền tải nhiều file tự động khi tải hàng loạt.
- Extension chỉ tải khi người dùng bấm; không mở tab item và không chạy tác vụ nền sau khi đóng dashboard.

## Đảm bảo đúng gallery

- Ưu tiên URL gallery được Fetch Metrics lưu vào database; nếu chưa có, request HTML `/itm/{id}` trực tiếp từ extension.
- Chỉ lấy ảnh từ vùng gallery của đúng listing hoặc dữ liệu Product JSON-LD khớp Item ID. Nếu chỉ xác minh được ảnh đại diện, đánh dấu Partial; không tìm ảnh từ Similar/Sponsored.
- Thử ảnh `s-l1600`, chỉ fallback `s-l500` nếu bản 1600 trả 404 và đánh dấu Partial.
- Kiểm tra bytes trả về phải là ảnh thật; hạn chế 24 ảnh/listing, 18MB/ảnh, 200MB tổng ảnh/listing; dừng an toàn khi eBay trả 403/429. Nếu JavaScript tải gallery động, request HTML có thể không chứa đủ ảnh; không cam kết lấy 100% gallery mọi listing.
- Tải tối đa 3 ảnh của một listing đồng thời. Lưu checkpoint theo **sản phẩm** và trạng thái kết quả vào IndexedDB; nếu dừng giữa sản phẩm, tải lại sản phẩm đó có thể ghi đè những ảnh đã hoàn thành.

## Cập nhật không mất dữ liệu

1. Trong v2.2.0, bấm **Export toàn DB JSON** để sao lưu.
2. Giải nén v2.2.1, chép file mới vào đúng thư mục đã **Load unpacked** của extension cũ, không xóa extension. Vào `chrome://extensions` và bấm Reload.
3. Mở Dashboard, kiểm tra database và thử icon ở một sản phẩm. Các mục đã tải ZIP ở v2.2.0 được coi là **chưa tải folder**, để tải lại khi cần.
4. Giữ dashboard mở trong lúc tải. Nếu xảy ra 403/429, chờ truy cập bình thường rồi dùng **Tiếp tục tải ảnh**, không cố vượt chặn.

Giữ nguyên quyền `downloads`, `tabs`, `scripting`, `unlimitedStorage` và host permissions ebay.com/ebayimg.com từ v2.2.0. Tải ảnh để nghiên cứu không tự động cấp quyền tái sử dụng thương mại.
