import { createBrowserRouter } from "react-router-dom";
import { HomeRedirect, RequireRole, StaffLayout } from "./StaffLayout";
import LoginPage from "@/features/auth/LoginPage";
import NoAccessPage, { NotFoundPage } from "@/features/auth/NoAccessPage";
import W01PickQueuePage from "@/features/warehouse/W01PickQueuePage";
import W02PickSheetPage from "@/features/warehouse/W02PickSheetPage";
import W03PackPage from "@/features/warehouse/W03PackPage";
import W04HandoverPage from "@/features/warehouse/W04HandoverPage";
import W05TransfersPage from "@/features/warehouse/W05TransfersPage";
import W06ReturnsPage from "@/features/warehouse/W06ReturnsPage";
import S01OrdersPage from "@/features/store/S01OrdersPage";
import S02OrderPage from "@/features/store/S02OrderPage";
import S03TransfersPage from "@/features/store/S03TransfersPage";
import S04HandoverPage from "@/features/store/S04HandoverPage";
import Q01IssuesPage from "@/features/backoffice/Q01IssuesPage";

export const router = createBrowserRouter([
  { path: "/dang-nhap", element: <LoginPage /> },
  {
    element: <StaffLayout />,
    children: [
      { path: "/", element: <HomeRedirect /> },
      { path: "/khong-co-quyen", element: <NoAccessPage /> },
      {
        element: <RequireRole roles={["warehouse_staff"]} />,
        children: [
          { path: "/kho/don-can-nhat", element: <W01PickQueuePage /> },
          { path: "/kho/don/:code", element: <W02PickSheetPage /> },
          { path: "/kho/don/:code/dong-goi", element: <W03PackPage /> },
          { path: "/kho/ban-giao", element: <W04HandoverPage /> },
          { path: "/kho/phieu-chuyen", element: <W05TransfersPage /> },
          { path: "/kho/phieu-chuyen/:code", element: <W05TransfersPage /> },
          { path: "/kho/hang-hoan", element: <W06ReturnsPage /> },
        ],
      },
      {
        element: <RequireRole roles={["store_staff"]} />,
        children: [
          { path: "/cua-hang/don", element: <S01OrdersPage /> },
          { path: "/cua-hang/don/:code", element: <S02OrderPage /> },
          { path: "/cua-hang/nhan-hang-chuyen", element: <S03TransfersPage /> },
          { path: "/cua-hang/nhan-hang-chuyen/:code", element: <S03TransfersPage /> },
          { path: "/cua-hang/giao-don", element: <S04HandoverPage /> },
        ],
      },
      {
        element: <RequireRole roles={["manager"]} />,
        children: [
          { path: "/quan-ly/don-can-xu-ly", element: <Q01IssuesPage /> },
          { path: "/quan-ly/don-can-xu-ly/:code", element: <Q01IssuesPage /> },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
