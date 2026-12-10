-- =========================================================
-- Turkify: Stremio & Nuvio Türkçe Meta Veritabanı Şeması
-- =========================================================

CREATE TABLE IF NOT EXISTS public.translated_meta (
    id TEXT PRIMARY KEY,                       -- IMDb ID (örn: tt1375666, tt0903747)
    type TEXT NOT NULL,                        -- 'movie' veya 'series'
    title TEXT NOT NULL,                       -- Başlık (veya Türkçe başlık)
    original_title TEXT,                       -- Orijinal başlık
    overview TEXT,                             -- Türkçe film/dizi konusu
    genres JSONB DEFAULT '[]'::jsonb,          -- Türkçe türler listesi (Aksiyon, vb.)
    videos JSONB DEFAULT '[]'::jsonb,          -- Dizi bölümleri ve Türkçe özetleri
    poster TEXT,                               -- Afiş görseli
    background TEXT,                           -- Arka plan görseli
    logo TEXT,                                 -- Şeffaf logo görseli
    imdb_rating TEXT,                          -- IMDb puanı
    release_info TEXT,                         -- Yayın yılı (örn: 2024)
    runtime TEXT,                              -- Süre (örn: 148 min)
    director JSONB DEFAULT '[]'::jsonb,        -- Yönetmenler
    "cast" JSONB DEFAULT '[]'::jsonb,            -- Oyuncular
    source TEXT DEFAULT 'auto',                -- 'tmdb', 'google', 'mymemory'
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Hızlı sorgulama indeksleri
CREATE INDEX IF NOT EXISTS idx_translated_meta_type ON public.translated_meta(type);
CREATE INDEX IF NOT EXISTS idx_translated_meta_updated ON public.translated_meta(updated_at DESC);

-- Row Level Security (RLS)
ALTER TABLE public.translated_meta ENABLE ROW LEVEL SECURITY;

-- Herkes okuyabilir (Stremio ve Nuvio istemcileri için açık okuma)
CREATE POLICY "Allow public read access"
ON public.translated_meta FOR SELECT
USING (true);

-- Not: INSERT ve UPDATE yetkileri sunucu tarafında SUPABASE_SERVICE_ROLE_KEY
-- ile yönetilir. Dışarıdan anonim key ile manipülasyon tamamen engellenmiştir.

-- =========================================================
-- Turkify: KVKK Uyumlu Anonim Günlük İstatistik Şeması
-- =========================================================

CREATE TABLE IF NOT EXISTS public.daily_analytics (
    id TEXT PRIMARY KEY,                       -- 'YYYY-MM-DD:hash:Client'
    date DATE NOT NULL DEFAULT CURRENT_DATE,    -- '2026-10-30'
    visitor_hash TEXT NOT NULL,                 -- SHA-256 (32 karakter) anonimleştirilmiş özet
    client_type TEXT NOT NULL DEFAULT 'Other',  -- 'Nuvio', 'Stremio', 'Web', 'Other'
    country TEXT DEFAULT 'TR',                  -- 'TR', 'DE', vb.
    city TEXT DEFAULT '',                       -- 'Istanbul', 'Ankara', vb.
    request_count INT NOT NULL DEFAULT 1,       -- O günkü toplam istek sayısı
    first_seen_at TIMESTAMPTZ DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT uq_daily_visitor UNIQUE (date, visitor_hash, client_type)
);

CREATE INDEX IF NOT EXISTS idx_daily_analytics_date ON public.daily_analytics(date DESC);
CREATE INDEX IF NOT EXISTS idx_daily_analytics_client ON public.daily_analytics(client_type);
CREATE INDEX IF NOT EXISTS idx_daily_analytics_visitor_hash ON public.daily_analytics(visitor_hash);
-- Not: idx_daily_analytics_date_hash kaldırıldı çünkü uq_daily_visitor (date, visitor_hash, client_type) bileşik indeksi bu alanı zaten kapsıyor.

-- daily_analytics tablosu tamamen kilitlidir (RLS aktif, doğrudan anonim erişim yok).
-- Yalnızca SECURITY DEFINER olan record_daily_visit() ve get_turkify_stats() fonksiyonları
-- ile sunucu taraflı güvenli erişim sağlanır.
ALTER TABLE public.daily_analytics ENABLE ROW LEVEL SECURITY;

-- Atomik Ziyaretçi Kayıt Fonksiyonu (Eşzamanlı ve Hızlı)
CREATE OR REPLACE FUNCTION public.record_daily_visit(
    p_visitor_hash TEXT,
    p_client_type TEXT DEFAULT 'Other',
    p_country TEXT DEFAULT 'TR',
    p_city TEXT DEFAULT ''
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_today DATE := (NOW() AT TIME ZONE 'Europe/Istanbul')::DATE;
    v_id TEXT := v_today || ':' || p_visitor_hash || ':' || p_client_type;
BEGIN
    INSERT INTO public.daily_analytics (id, date, visitor_hash, client_type, country, city, request_count, first_seen_at, last_seen_at)
    VALUES (v_id, v_today, p_visitor_hash, p_client_type, p_country, p_city, 1, NOW(), NOW())
    ON CONFLICT (id)
    DO UPDATE SET
        request_count = public.daily_analytics.request_count + 1,
        last_seen_at = NOW(),
        city = CASE WHEN public.daily_analytics.city = '' AND p_city <> '' THEN p_city ELSE public.daily_analytics.city END;
EXCEPTION
    WHEN unique_violation THEN
        UPDATE public.daily_analytics
        SET
            request_count = public.daily_analytics.request_count + 1,
            last_seen_at = NOW(),
            city = CASE WHEN public.daily_analytics.city = '' AND p_city <> '' THEN p_city ELSE public.daily_analytics.city END
        WHERE date = v_today AND visitor_hash = p_visitor_hash AND client_type = p_client_type;
END;
$$;

-- İstatistik Çekme Fonksiyonu (Tek Geçişli CTE Optimizasyonu: Yeni vs Sadık Kullanıcı, Şehir Sıralaması, Tüm Zamanlar)
CREATE OR REPLACE FUNCTION public.get_turkify_stats(p_days INT DEFAULT 7)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    result JSON;
    v_today DATE := (NOW() AT TIME ZONE 'Europe/Istanbul')::DATE;
BEGIN
    WITH first_seen AS (
        SELECT visitor_hash, MIN(date) AS first_date
        FROM public.daily_analytics
        GROUP BY visitor_hash
    ),
    today_rows AS (
        SELECT da.visitor_hash, da.client_type, da.country, da.city, da.request_count, fs.first_date
        FROM public.daily_analytics da
        JOIN first_seen fs ON fs.visitor_hash = da.visitor_hash
        WHERE da.date = v_today
    ),
    recent_rows AS (
        SELECT da.date, da.visitor_hash, da.request_count, fs.first_date
        FROM public.daily_analytics da
        JOIN first_seen fs ON fs.visitor_hash = da.visitor_hash
        WHERE da.date >= (v_today - (p_days - 1)) AND da.date <= v_today
    )
    SELECT json_build_object(
        'total_unique_visitors_all_time', (SELECT COUNT(*) FROM first_seen),
        'total_requests_all_time', (SELECT COALESCE(SUM(request_count), 0) FROM public.daily_analytics),
        'total_unique_visitors_today', (SELECT COUNT(DISTINCT visitor_hash) FROM today_rows),
        'new_visitors_today', (SELECT COUNT(DISTINCT visitor_hash) FROM today_rows WHERE first_date = v_today),
        'returning_visitors_today', (SELECT COUNT(DISTINCT visitor_hash) FROM today_rows WHERE first_date < v_today),
        'total_requests_today', (SELECT COALESCE(SUM(request_count), 0) FROM today_rows),
        'platforms_today', (
            SELECT COALESCE(json_object_agg(client_type, count), '{}'::json) FROM (
                SELECT client_type, COUNT(DISTINCT visitor_hash) AS count
                FROM today_rows
                GROUP BY client_type
                ORDER BY count DESC
            ) s
        ),
        'countries_today', (
            SELECT COALESCE(json_object_agg(country, count), '{}'::json) FROM (
                SELECT COALESCE(country, 'Unknown') AS country, COUNT(DISTINCT visitor_hash) AS count
                FROM today_rows
                GROUP BY country
                ORDER BY count DESC
                LIMIT 5
            ) c
        ),
        'top_cities_today', (
            SELECT COALESCE(json_agg(city_stat), '[]'::json) FROM (
                SELECT 
                    COALESCE(NULLIF(city, ''), 'Bilinmiyor') AS city,
                    country,
                    COUNT(DISTINCT visitor_hash) AS users,
                    SUM(request_count) AS requests
                FROM today_rows
                GROUP BY city, country
                ORDER BY requests DESC
                LIMIT 10
            ) city_stat
        ),
        'recent_days', (
            SELECT COALESCE(json_agg(day_stat), '[]'::json) FROM (
                SELECT
                    d.day_date AS date,
                    COUNT(DISTINCT rr.visitor_hash) AS unique_visitors,
                    COUNT(DISTINCT CASE WHEN rr.first_date = d.day_date THEN rr.visitor_hash END) AS new_visitors,
                    COUNT(DISTINCT CASE WHEN rr.first_date < d.day_date THEN rr.visitor_hash END) AS returning_visitors,
                    COALESCE(SUM(rr.request_count), 0) AS total_requests
                FROM (
                    SELECT (v_today - i)::DATE AS day_date
                    FROM generate_series(0, p_days - 1) i
                ) d
                LEFT JOIN recent_rows rr ON rr.date = d.day_date
                GROUP BY d.day_date
                HAVING COUNT(DISTINCT rr.visitor_hash) > 0 OR SUM(rr.request_count) > 0
                ORDER BY d.day_date DESC
            ) day_stat
        )
    ) INTO result;
    RETURN result;
END;
$$;

-- =========================================================
-- Güvenlik Sertleştirmesi (Security Hardening):
-- Fonksiyonların dışarıdan anon anahtarla doğrudan çağrılmasını engelle,
-- yalnızca sunucu taraflı service_role ile çalıştırılmasına izin ver.
-- =========================================================
REVOKE EXECUTE ON FUNCTION public.record_daily_visit FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_turkify_stats FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_daily_visit TO service_role;
GRANT EXECUTE ON FUNCTION public.get_turkify_stats TO service_role;
