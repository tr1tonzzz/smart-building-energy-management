# SBEMS — Smart Building Energy Management System

Hệ thống quản lý năng lượng tòa nhà gồm ba phần được tách rõ ràng:

- `firmware/`: C++/Arduino cho ESP32 (INA219, BH1750, DHT22, LD2410, relay, MQTT).
- `apps/api/`: Node.js + TypeScript + Express, nhận MQTT và cung cấp REST API.
- `apps/web/`: React + TypeScript + Vite dashboard.

## Bộ Tài liệu Nghiệp vụ BA chuẩn Doanh nghiệp (ISO 50001)

- [Tài liệu Yêu cầu Nghiệp vụ BRD & Tuân thủ ISO 50001](file:///c:/Users/admin/Documents/GitHub/smart-building-energy-management/docs/business_requirement_document.md)
- [Quy tắc Nghiệp vụ (BRM) & Sơ đồ Quy trình BPMN](file:///c:/Users/admin/Documents/GitHub/smart-building-energy-management/docs/business_rules_and_processes.md)
- [Kịch bản Sử dụng & Tiêu chí Chấp nhận (User Stories & Gherkin AC)](file:///c:/Users/admin/Documents/GitHub/smart-building-energy-management/docs/user_stories_and_acceptance_criteria.md)
- [Báo cáo Đánh giá Mức độ Đáp ứng Đặc tả (Spec Audit Report)](file:///c:/Users/admin/Documents/GitHub/smart-building-energy-management/docs/spec-audit-report.md)

## Chạy local

Yêu cầu Node.js 22+, pnpm 10+, Docker Desktop và PlatformIO (chỉ khi nạp ESP32).

```powershell
Copy-Item .env.example .env
docker compose up -d database
pnpm install
pnpm --filter @sbems/api migrate
pnpm --filter @sbems/api seed
pnpm dev
```

Sau đó mở dashboard tại `http://localhost:5173`; API health check tại
`http://localhost:3000/health`.

`seed` tạo tài khoản local `admin@sbems.local` / `change-me-now` (đổi bằng biến
`SEED_ADMIN_EMAIL` và `SEED_ADMIN_PASSWORD` trong `.env` trước khi seed).

Không cần ESP32 để thử dashboard lần đầu: khi API đang chạy, mở một terminal khác và
chạy `pnpm --filter @sbems/api simulate`. Lệnh này publish telemetry demo cho ba phòng.

## Firmware ESP32

1. Sao chép `firmware/include/secrets.example.h` thành `firmware/include/secrets.h`.
2. Điền Wi-Fi, MQTT host, building/floor/room ID.
3. Mở thư mục `firmware/` bằng PlatformIO và upload.

Firmware sử dụng các chân đúng theo hardware guide: GPIO 14 (LD2410), 4 (DHT22),
21/22 (I2C), 25 (relay HVAC) và 33 (relay đèn). Nó publish QoS 1 mỗi 5 giây vào
`sbems/telemetry/{building}/{floor}/{room}` và nhận lệnh relay có ACK.

Lần đầu chạy, MAC của ESP32 phải khớp một thiết bị trong database. Demo seed dùng
`AA:BB:CC:11:22:33` đến `AA:BB:CC:11:22:35`; hãy thay MAC mẫu trong `seed.ts` bằng
MAC thực của board (in qua Serial Monitor) trước khi dùng phần cứng thật.

## Kiểm tra

```powershell
pnpm lint
pnpm test
pnpm build
```

`mqtt://` và cổng 1883 chỉ dùng local. Khi triển khai thật, cấu hình broker TLS (`mqtts://`/8883),
ACL theo thiết bị và chứng chỉ phù hợp trên ESP32.
