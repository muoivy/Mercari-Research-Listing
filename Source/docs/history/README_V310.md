# eBay + Mercari Unified Multi-Niche Listing Workspace v3.1.0

## Những gì đã triển khai
- Giữ nguyên DB eBay, Gallery, Filter, Published Registry, Persistence, Confirmation, Clear All/Undo.
- Tạo thêm Mapping `tshirt` cho **Men > Tops > T-shirts**, Template tên chính xác `Tshirt` lấy từ JSON probe. Khách hàng cần có template này trong tài khoản Mercari.
- Size theo đúng dropdown React tại `input[data-testid="Size"]`, option `li[data-testid="Size-option"]`, dùng `aria-label` phân biệt **Regular XL** và **Tall XL**.
- Chọn Size riêng từng thẻ, đổi nhóm Regular/Tall/Big, Bulk Size theo sản phẩm đã chọn, sửa Price/Title/Mapping trực tiếp.
- Lọc Queue theo tên/ID, ngách và trạng thái; chọn toàn bộ kết quả đang lọc.
- Dynamic field registry trong `niche-fields.js`; chỉ field `size` đã có dữ liệu DOM thực tế. Unsupported required fields dừng sản phẩm, không phỏng đoán.
- `stepSize` chạy sau Template, Title, Brand, Condition; trước Shipping, Price. Verify `input.value` và trạng thái đã chọn ở cùng tab trước khi click List.

## Cảnh báo dữ liệu / an toàn
- Không tự đoán Size. Với ngách T-Shirt, mỗi item phải có Size được chỉ định rõ hoặc được gán bằng Bulk Size.
- Weight, Brand, Condition, Category và quyền sử dụng ảnh phải đúng với hàng bạn thực sự bán.
- Mặc định T-Shirt **chưa cấu hình cân nặng (0 oz)** để bắt buộc người bán nhập oz thực tế trước khi chạy. Carrier/Shoebox cũng phải kiểm tra phù hợp với sản phẩm thực.
- Không có API bypass/chống bot, không tự xử lý CAPTCHA hay bỏ qua giới hạn Mercari.
- Không tự publish lại nếu submit status chưa rõ.
- Tab Mimic cần mở; Chrome MV3 không cam kết chạy vô hạn.
- Logic v3.1 đã qua kiểm thử cú pháp và mô phỏng; chưa test live toàn bộ category T-Shirt trong Mimic.

## Nâng cấp không mất dữ liệu
1. Export dữ liệu và backup thư mục extension hiện tại.
2. Giải nén ZIP và **chép NỘI DUNG vào đúng folder extension đang được Chrome load**; không remove extension.
3. Reload tại `chrome://extensions`. Tab Mercari đã mở trước khi update nên được reload để nhận content script mới. Khi chạy Prepare, tool kiểm tra version và chỉ tự reload tab cũ nếu form đang trống.
4. Mở Dashboard: mapping T-Shirt được tạo sẵn, kiểm tra Template `Tshirt` đã có và **đặt cân nặng thực tế** rồi Save Mapping.
5. Ở Queue, chọn Mapping T-Shirt rồi chọn nhóm Size/Size; hoặc chọn các áo và Bulk Size.
6. Kiểm tra giá/ảnh/Category/ZIP, dùng Draft thử và một listing thật đã được cho phép trước khi mở rộng.

## Chưa triển khai
Color/Material/Style hoặc các dropdown ở danh mục khác chưa có DOM log nên chưa được tự động điều khiển. Có thể thêm Mapping mới cho danh mục dùng chung trường cũ; nếu có required field khác phải thu thập DOM để bổ sung handler an toàn.
