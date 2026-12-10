# Mercari Research & Listing

**Version:** 3.4.10 — Extended Size System

## Cấu trúc repository

```text
Extension/   # Bản cài đặt trực tiếp, không cần build
Source/      # Full source, công cụ build, bộ kiểm thử và tài liệu
README.md    # Hướng dẫn repository
```

- [Extension/manifest.json](Extension/manifest.json): manifest của bản cài đặt Chrome MV3.
- [Source/README.md](Source/README.md): tài liệu đầy đủ.
- [Source/CHANGELOG.md](Source/CHANGELOG.md): lịch sử cập nhật.
- [Source/docs/ARCHITECTURE.md](Source/docs/ARCHITECTURE.md): kiến trúc source.

## Chức năng

- eBay Bulk Research: nghiên cứu sản phẩm, lọc và phân tích dữ liệu.
- Manual Product Research: thu thập sản phẩm Amazon và eBay.
- Mercari Shop Research: quản lý dữ liệu nghiên cứu shop, Gallery và Description.
- Mercari Auto Listing: Queue, Mapping, lưu nháp/đăng bán cho hàng hóa đủ điều kiện.

## Cập nhật v3.4.10

- Bổ sung 74 lựa chọn Size nữ; giữ nguyên 21 Size nam và 29 Size Shoes.
- Đồng bộ danh sách Size giữa Bulk Edit và từng card.
- Direct Listing giữ Category Mercari tự điền, không tự quy đổi Size nam/nữ.
- Kiểm tra Size thực tế trước khi lưu/đăng.
- Không thay đổi schema database.

## Cài đặt / cập nhật

1. Dừng batch đang chạy trước khi cập nhật.
2. Giải nén ZIP vào thư mục repository hiện tại, giữ nguyên `.git`.
3. Nếu extension đã được cài từ thư mục `Extension/`, giữ nguyên đường dẫn đó và Reload tại `chrome://extensions/` (hoặc trang quản lý extension của Mimic). Không Remove extension đang dùng.
4. Nếu cài mới, bật Developer mode, chọn Load unpacked và chọn thư mục `Extension/` chứa `manifest.json`.
5. Kiểm tra một sản phẩm bằng Save Draft trước khi chạy hàng loạt.

## Phát triển

Chỉnh sửa trong `Source/`; tham khảo tài liệu và công cụ build/test đi kèm. Khi phát hành, đồng bộ bản runtime đã kiểm tra vào `Extension/`. Không đưa dữ liệu tài khoản hoặc dữ liệu trình duyệt vào Git.

Chỉ thu thập dữ liệu khi được phép và sử dụng hình ảnh, mô tả có quyền sử dụng; Size, Condition và các thông tin hàng hóa phải đúng thực tế.

## Kiểm tra bản đóng gói

Hai thư mục được đóng gói nguyên trạng từ hai ZIP v3.4.10 đã phát hành. README của bản phát hành ghi nhận 167/167 bài kiểm thử Node.js đạt và kiểm thử Chromium mô phỏng. Lần đóng gói này chỉ kiểm tra tính toàn vẹn ZIP, phiên bản manifest và sự đồng nhất của các file runtime; không chạy lại bộ test hay listing thật trên Mimic.

Thư mục `.git` không đi kèm để bảo toàn lịch sử và cấu hình Git của repository hiện tại.
