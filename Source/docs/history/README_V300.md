# eBay Bulk Research + Mercari Persistent Auto Listing Engine v3.0.0

## Mục tiêu

Một nút **Start** trên Dashboard giao việc cho Automation Engine của Chrome MV3. Sau khi nhận việc, Engine tự xử lý lần lượt các sản phẩm được chọn, lưu checkpoint từng công đoạn và tự tiếp tục khi Dashboard đóng, service worker thức dậy, hoặc profile Chrome khởi động lại (miễn Mimic đang mở và phiên Mercari còn hợp lệ).

Không thể cam kết 100% tất cả listing thành công: website, mạng, phiên đăng nhập, CAPTCHA, ZIP, dữ liệu sản phẩm và chính sách sàn là yếu tố bên ngoài. Engine ưu tiên **không mất Queue, không đăng trùng, biết lỗi nào được thử lại, và không âm thầm đứng**.

## Sử dụng

1. Sao lưu nguyên thư mục extension đang sử dụng và Export Mercari JSON Log / database trước khi nâng cấp.
2. Giải nén ZIP, **chép nội dung vào CHÍNH thư mục extension v2.5.2 đã cài**. Không gỡ extension; không dùng folder khác vì sẽ làm thay đổi Extension ID và mất quyền truy cập IndexedDB cũ.
3. Vào `chrome://extensions` → Reload extension. Tối thiểu Chromium/Chrome **120**. Dùng profile **Mimic đang đăng nhập Mercari**.
4. Dashboard → Mercari Listing Queue. Sửa Title, Price, Mapping, Photos ngay trên thẻ hoặc dùng Bulk Editor; chọn các sản phẩm dự định chạy (Chọn tất cả nếu muốn toàn Queue).
5. Chọn **Save Draft** hoặc **PUBLISH LIVE**, số lượng mặc định **0 = tất cả đã chọn**, khoảng nghỉ tối thiểu 45s, rồi bấm **Start** một lần. PUBLISH LIVE đăng thật, không có hộp thoại xác nhận thứ hai.
6. Có thể đóng Dashboard, nhưng **đừng đóng profile Mimic**. Mở lại Dashboard để theo dõi progress, log, Pause/Resume. Worker Mercari sử dụng tab trong cùng profile; có thể đưa tab lên trước cho ổn định.
7. Nếu xuất hiện `paused-attention`, xử lý sự cố tài khoản/trang trước rồi bấm **Tiếp tục Queue**; nếu có `needs-review`, kiểm tra item đó bằng tay và lịch sử Published Registry. Không bấm đăng lại item pending.

## Cơ chế điều phối

- Service worker `persistent-runner.js` + `chrome.alarms` (watchdog 30 giây + alarm đánh thức công đoạn kế tiếp).
- Checkpoint `chrome.storage.local[erfb_mercari_engine_v300]`: `idle`, `create-inflight`, `tab-ready`, `gallery-inflight`, `gallery-ready`, `fill-inflight`, `form-filled`, `verify-inflight`, `verified`, `submission-pending`, `draft-pending`, `done`.
- Sau restart giữa **công đoạn trước bấm List**: đóng tab thao tác chưa hoàn thiện do Engine sở hữu, tạo form sạch, thử lại tối đa **2 lần**.
- Sau khi **có khả năng đã gửi List**: chỉ chờ/đối soát Confirmation; không gửi lại nút List. Khi tìm thấy URL `/sell/confirmation/m.../`, ghi `eBay itemId ↔ Mercari ID / liveUrl` vào Published Registry và chuyển sang item khác. Khi Confirmation đến muộn ở tab bị giữ lại, tự đồng bộ registry.
- Một item dữ liệu không hợp lệ hoặc gallery lỗi sau các lượt phục hồi được đưa vào `needs-review` để các item còn lại có thể tiếp tục. Khi cần CAPTCHA/đăng nhập hoặc nhiều lần không rõ kết quả đăng, toàn bộ lượt chuyển sang `paused-attention` thay vì thử bypass hoặc spam.
- Giữ tối đa **3 lượt submit chưa rõ** trước khi yêu cầu xử lý, tránh mở vô hạn tab cần đối soát.
- Tab được tạo bởi Engine sẽ đóng sau khi listing hoàn thành; tab có lượt đăng chưa rõ được giữ để bảo toàn chứng cứ.
- Dữ liệu sản phẩm gốc eBay và UI eBay/Gallery không bị thay đổi. Hàng đợi và lịch sử đăng là dữ liệu riêng. `Clear All Queue` không xóa Published Registry.

## Giới hạn và quy tắc vận hành

- Chỉ sử dụng với nội dung/ảnh bạn được phép đăng, mô tả thật và quyền tự động hóa phù hợp với Mercari.
- Không tự bypass CAPTCHA, login, các hạn chế tài khoản, 403/429 hay endpoint riêng tư.
- Không có guarantee về chuyển trạng thái UI của Mercari khi website đổi DOM. Bản này cần **kiểm thử live trên Mimic trước khi chạy batch lớn**.
- Chrome MV3 service worker không thể chạy mã mãi mãi; watchdog và checkpoint giúp phục hồi nhưng Chrome/Mimic phải đang mở. Khi đóng profile, Engine chỉ tiếp tục sau khi profile mở lại.
- Nếu trình duyệt bị crash **ngay sau khi server nhận List**, registry giữ attempt pending. Khi chưa đối soát được Confirmation, trạng thái cần kiểm tra thay vì đăng lại.
- Lượt được giao tối đa 10.000 sản phẩm theo cấu hình hiện tại; không hứa hẹn giới hạn vô hạn hay throughput thực tế. Hãy chạy kiểm thử 1–3 listing thật trước rồi mở rộng dần.

## Kiểm thử đã thực hiện

Chạy `node tests/persistent-runner.test.cjs` để chạy mock Chrome API + mock Mercari. Test bao gồm 100 listing mô phỏng hoàn thành, chống trùng, khôi phục, late Confirmation, pause/resume, không retry sau List và khởi động song song. **Không phải test đăng thật**.

Xem `TEST_PLAN_V300.md`, `VALIDATION_V300.md`, `ARCHITECTURE_V300.md`.
