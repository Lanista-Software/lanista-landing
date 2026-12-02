#!/usr/bin/env bash
# GA4 + Search Console ham verilerini reports/<tarih>/ altına JSON olarak yazar.
# Kullanım: bash scripts/rapor.sh   (Mac'te, gcloud oturumu açıkken)
set -u
cd "$(dirname "$0")/.."
SA=ga-admin@lanista-parca-katalog.iam.gserviceaccount.com
T=$(gcloud auth print-access-token --impersonate-service-account=$SA --scopes=https://www.googleapis.com/auth/analytics.readonly 2>/dev/null)
TS=$(gcloud auth print-access-token --impersonate-service-account=$SA --scopes=https://www.googleapis.com/auth/webmasters.readonly 2>/dev/null)
[ -z "$T" ] && { echo "GA token alınamadı (gcloud auth login?)"; exit 1; }
OUT="reports/$(date +%Y-%m-%d)"; mkdir -p "$OUT"
U="https://analyticsdata.googleapis.com/v1beta/properties/252432555"
S="https://searchconsole.googleapis.com/webmasters/v3/sites/sc-domain%3Alanista.com.tr"
ga(){ curl -s -X POST -H "Authorization: Bearer $T" -H "Content-Type: application/json" "${U}:runReport" -d "$2" > "$OUT/ga_$1.json"; }
sc(){ curl -s -X POST -H "Authorization: Bearer $TS" -H "Content-Type: application/json" "${S}/searchAnalytics/query" -d "$2" > "$OUT/sc_$1.json"; }
R2='"dateRanges":[{"startDate":"4daysAgo","endDate":"today","name":"son"},{"startDate":"8daysAgo","endDate":"5daysAgo","name":"onceki"}]'
ga gunluk '{"dateRanges":[{"startDate":"28daysAgo","endDate":"today"}],"dimensions":[{"name":"date"}],"metrics":[{"name":"activeUsers"},{"name":"newUsers"},{"name":"sessions"},{"name":"engagedSessions"},{"name":"screenPageViews"},{"name":"averageSessionDuration"},{"name":"bounceRate"},{"name":"keyEvents"}],"orderBys":[{"dimension":{"dimensionName":"date"}}]}'
ga kaynak "{$R2,\"dimensions\":[{\"name\":\"sessionSourceMedium\"}],\"metrics\":[{\"name\":\"sessions\"},{\"name\":\"activeUsers\"},{\"name\":\"engagedSessions\"},{\"name\":\"keyEvents\"}],\"limit\":50}"
ga kanal "{$R2,\"dimensions\":[{\"name\":\"sessionDefaultChannelGroup\"}],\"metrics\":[{\"name\":\"sessions\"},{\"name\":\"activeUsers\"},{\"name\":\"engagedSessions\"},{\"name\":\"keyEvents\"}]}"
ga sayfa "{$R2,\"dimensions\":[{\"name\":\"pagePath\"}],\"metrics\":[{\"name\":\"screenPageViews\"},{\"name\":\"activeUsers\"},{\"name\":\"userEngagementDuration\"}],\"limit\":50}"
ga giris "{$R2,\"dimensions\":[{\"name\":\"landingPage\"}],\"metrics\":[{\"name\":\"sessions\"},{\"name\":\"engagedSessions\"},{\"name\":\"keyEvents\"}],\"limit\":50}"
ga olay "{$R2,\"dimensions\":[{\"name\":\"eventName\"}],\"metrics\":[{\"name\":\"eventCount\"},{\"name\":\"totalUsers\"}],\"limit\":50}"
ga cta "{$R2,\"dimensions\":[{\"name\":\"customEvent:cta_name\"}],\"metrics\":[{\"name\":\"eventCount\"}],\"dimensionFilter\":{\"filter\":{\"fieldName\":\"eventName\",\"stringFilter\":{\"value\":\"cta_click\"}}},\"limit\":50}"
ga lead "{$R2,\"dimensions\":[{\"name\":\"eventName\"},{\"name\":\"customEvent:form_type\"},{\"name\":\"sessionSourceMedium\"}],\"metrics\":[{\"name\":\"eventCount\"}],\"dimensionFilter\":{\"filter\":{\"fieldName\":\"eventName\",\"inListFilter\":{\"values\":[\"generate_lead\",\"plan_click\",\"contact_click\"]}}},\"limit\":50}"
ga cihaz_ulke "{$R2,\"dimensions\":[{\"name\":\"deviceCategory\"},{\"name\":\"country\"}],\"metrics\":[{\"name\":\"sessions\"},{\"name\":\"activeUsers\"}],\"limit\":50}"
ga grup "{$R2,\"dimensions\":[{\"name\":\"customEvent:content_group\"}],\"metrics\":[{\"name\":\"eventCount\"}],\"dimensionFilter\":{\"filter\":{\"fieldName\":\"eventName\",\"stringFilter\":{\"value\":\"page_view\"}}}}"
E=$(date -v-0d +%Y-%m-%d 2>/dev/null || date +%Y-%m-%d); B=$(date -v-28d +%Y-%m-%d 2>/dev/null || date -d '28 days ago' +%Y-%m-%d)
B8=$(date -v-8d +%Y-%m-%d 2>/dev/null || date -d '8 days ago' +%Y-%m-%d)
sc gunluk "{\"startDate\":\"$B\",\"endDate\":\"$E\",\"dimensions\":[\"date\"]}"
sc sorgu "{\"startDate\":\"$B8\",\"endDate\":\"$E\",\"dimensions\":[\"query\"],\"rowLimit\":100}"
sc sayfa "{\"startDate\":\"$B8\",\"endDate\":\"$E\",\"dimensions\":[\"page\"],\"rowLimit\":100}"
sc sorgu_gun "{\"startDate\":\"$B8\",\"endDate\":\"$E\",\"dimensions\":[\"date\",\"query\"],\"rowLimit\":500}"
sc ulke_cihaz "{\"startDate\":\"$B8\",\"endDate\":\"$E\",\"dimensions\":[\"device\"]}"
curl -s -H "Authorization: Bearer $TS" "${S}/sitemaps" > "$OUT/sc_sitemaps.json"
echo "TAMAM: $OUT"; ls -la "$OUT"
