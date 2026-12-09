# eBay + Mercari v3.0.1 - Khong khoa 4-5 phut khi ITEM tra 403

1. Gia han sang v3.0.1 bang cach ghi de noi dung vao cung thu muc extension cu va Reload. Khong Remove extension cu. Sao luu database truoc khi cai.
2. Fetch Metrics: khi mot ITEM nhan HTTP 403, tool ghi `ITEM_403_SKIPPED`, danh dau item loi va sang item tiep theo. Khong auto retry item 403 trong cung luot.
3. Truy van 403 tu Search hoac Gallery chi dung tac vu dang lam; khong dat khoa global 4-5 phut.
4. HTTP 429 van dung va tam khoa 5 phut de ton trong rate limit.
5. Ban v3.0.0 co luu `accessHold` 403 cu trong IndexedDB thi v3.0.1 bo qua ngay sau khi Reload.
6. Neu nhieu item deu nhan 403, se co nhieu item `error`; khong co du lieu metrics duoc suy doan. Khong dung proxy/bypass de vuot tu choi truy cap.
7. Batch Mercari, Published Registry, Anti-duplicate va Gallery mapping khong thay doi.
