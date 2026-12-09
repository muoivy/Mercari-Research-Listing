# v3.1.1 - Sửa chọn Size T-Shirt

Cập nhật lên đúng thư mục extension hiện dùng, không xóa extension cũ; backup dữ liệu trước. Reload tại chrome://extensions. **Đóng/reload tab Mercari /sell/** đã mở trước khi cập nhật nếu đang ở form chưa có dữ liệu; nếu có form đang chỉnh dở thì lưu nháp/kiểm tra thủ công trước.

**Thử lại**: Dashboard > Listing Queue > chọn Mapping `T-Shirt · Men` cho áo, nhập cân nặng thật vào Niche Profile nếu chưa có, chọn Size Group và Size chính xác trên từng thẻ (hoặc Bulk Size), sau đó Start một item. Nếu Mapping cũ dùng Template `Tshirt` nhưng `requiresSize` bị tắt, v3.1.1 vẫn buộc Size.

Engine phải log `NICHE_SIZE_DISCOVERY` và `NICHE_SIZE_VERIFIED` trước `PUBLISH_PREFLIGHT`/List. Nếu không thấy Size hoặc Size sai, item bị lỗi trước khi đăng, không đoán Size.

Phiên bản này chưa có kết quả kiểm thử đăng thật T-Shirt trên Mercari/Mimic. Khi lỗi vẫn còn, Export JSON Log để phân tích trạng thái từng bước.
