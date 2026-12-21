import type { AppProps } from "next/app";
import Head from "next/head";
import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PrimeReactProvider } from "primereact/api";
import { I18nextProvider } from "react-i18next";
import { AuthProvider } from "@/features/auth/AuthContext";
import { setDocumentLanguage } from "@/i18n/documentLanguage";
import { getPersistedLocale } from "@/services/bahmni/auth";
import { PatientRouteGuard } from "@/features/registration/PatientRouteGuard";
import i18n from "@/i18n";
import "primereact/resources/themes/lara-light-blue/theme.css";
import "primereact/resources/primereact.min.css";
import "primeicons/primeicons.css";
import "primeflex/primeflex.css";
import "react-big-calendar/lib/css/react-big-calendar.css";
import "@/styles/globals.css";
import "@/styles/consultation-documents.css";
import "@/styles/consultation-diagnosis.css";
import "@/styles/consultation-orders.css";
import "@/styles/orders.css";
import "@/styles/allergies.css";
import "@/styles/medication.css";
import "@/styles/ipd.css";
import "@/styles/appointments.css";
import "@/styles/document-upload.css";
import "@/styles/admin-audit-log.css";
import "@/styles/admin-beds.css";
import "@/styles/visual-system.css";

export default function App({ Component, pageProps }: AppProps) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } }));
  useEffect(() => { setDocumentLanguage(getPersistedLocale()); }, []);
  return <PrimeReactProvider value={{ ripple: true }}>
    <Head><title>HIS HCSBA</title><meta name="application-name" content="HIS HCSBA" /></Head>
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={i18n}><AuthProvider><PatientRouteGuard><Component {...pageProps} /></PatientRouteGuard></AuthProvider></I18nextProvider>
    </QueryClientProvider>
  </PrimeReactProvider>;
}
