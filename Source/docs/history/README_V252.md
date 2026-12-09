# v2.5.2 - Clear All Listing Queue

## Tính năng

- Nút **Xóa toàn bộ Queue (N)** ở thanh công cụ Listing Queue: 1 lần bấm là xóa hết các sản phẩm dự định list (không cần chọn từng thẻ hoặc hộp thoại xác nhận).
- **↶ Hoàn tác xóa (N)**: khôi phục Queue đã xóa gần nhất, kể cả sau khi reload Dashboard. Nếu đã thêm sản phẩm mới, hoàn tác sẽ **gộp** các sản phẩm cũ vào phía trước, không làm mất sản phẩm mới và không thêm trùng eBay Item ID.
- Không xóa `erfb_mercari_publish_registry_v1`, lịch sử chống đăng trùng, kết quả Mercari, log, mapping, hoặc database eBay.
- Nút Clear/Undo bị khóa khi Queue đang chạy Batch hoặc đang ở bước Prepare, để không xóa mục đang được xử lý.
- Sau Clear, việc thêm hàng loạt từ Filter hoặc từ bảng kết quả eBay hoạt động như cũ.

## Lưu ý

- Xóa Queue **không** hủy một listing đã đăng lên Mercari. Lịch sử chống trùng vẫn ngăn đăng lặp.
- Undo giữ **bản xóa gần nhất**. Xóa lần nữa thay thế điểm hoàn tác trước đó.
- Chế độ PUBLISH LIVE thực hiện thao tác đăng thật và chưa được kiểm chứng toàn diện trên tài khoản Mercari trong môi trường này. Test ít item trước.

## Nâng cấp

1. Sao lưu dữ liệu/extension hiện tại.
2. Giải nén v2.5.2 vào **chính thư mục extension cũ** và bấm Reload trong `chrome://extensions` để giữ extension ID và storage.
3. Trong Dashboard mục 05 bấm **Xóa toàn bộ Queue**. Sau đó bấm **+ Toàn bộ Filter hiện tại** để thêm danh sách khác.
