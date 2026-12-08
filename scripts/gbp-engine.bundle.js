// GERADO por scripts/build-gbp-engine.mjs — não editar à mão.
const DAY_MS = 24 * 60 * 60 * 1000;
function fieldValue(s, field) {
    const values = {
        title: s.profile.title,
        description: s.profile.description,
        phone: s.profile.phone,
        website: s.profile.website,
        regularHoursDays: s.profile.regularHoursDays,
        openingDate: s.profile.openingDate,
        servicesCount: s.profile.servicesCount,
        mediaLogo: s.media.logo,
        mediaCover: s.media.cover,
        mediaTotal: s.media.total,
        mediaOwner: s.media.owner,
        mediaCustomers: s.media.customers,
        mediaVideos: s.media.videos,
        lastOwnerMediaAt: s.media.lastOwnerMediaAt,
        lastPostAt: s.posts.lastPostAt,
        reviewsTotal: s.reviews.total,
        reviewsWithComment: s.reviews.withComment,
        reviewsReplied: s.reviews.replied,
    };
    if (!(field in values))
        throw new Error(`Campo de regra desconhecido: ${field}`);
    return values[field];
}
function isPresent(value) {
    if (value === null || value === undefined || value === '')
        return false;
    if (typeof value === 'number')
        return value > 0;
    return true;
}
function daysBetween(from, to) {
    return Math.floor((to.getTime() - new Date(from).getTime()) / DAY_MS);
}
function pct(part, total) {
    return total > 0 ? Math.round((part / total) * 100) : 0;
}
function statusFromThresholds(value, full, partial) {
    if (value >= full)
        return 100;
    if (value >= partial)
        return 50;
    return 0;
}
function rulePlain(rule) {
    switch (rule.type) {
        case 'max_length':
            return `até ${rule.max} caracteres`;
        case 'min_length':
            return `${rule.full}+ caracteres (50% a partir de ${rule.partial})`;
        case 'presence':
            return 'preenchido';
        case 'special_hours_current_year':
            return 'ao menos 1 neste ano ou nos próximos';
        case 'min_count':
        case 'ratio':
            return rule.type === 'ratio' ? `${rule.full}%+ (50% a partir de ${rule.partial}%)` : `${rule.full}+ (50% a partir de ${rule.partial})`;
        case 'days_since':
            return `até ${rule.full} dias (50% até ${rule.partial} dias)`;
        case 'average':
            return `${rule.full.toString().replace('.', ',')}+ (50% a partir de ${rule.partial.toString().replace('.', ',')})`;
        case 'trend':
            return `média recente igual ou acima da anterior (50% com queda de até ${rule.partialDrop.toString().replace('.', ',')})`;
    }
}
function evaluateCriterion(criterion, s, opts) {
    const override = opts.niche ? criterion.nicheOverrides?.[opts.niche] : undefined;
    const { notApplicable: _na, ...overrideRule } = override ?? {};
    void _na;
    const rule = { ...criterion.rule, ...overrideRule };
    const base = { key: criterion.key, action: criterion.action };
    const result = (status, currentValue, message) => ({
        ...base,
        status,
        currentValue,
        recommendedValue: rulePlain(rule),
        message,
    });
    switch (rule.type) {
        case 'max_length': {
            const len = (s.profile.title ?? '').trim().length;
            if (len === 0)
                return result(0, 'vazio', 'O nome do negócio está vazio.');
            if (len <= rule.max)
                return result(100, `${len} caracteres`, 'O nome do negócio está preenchido e dentro do limite.');
            return result(0, `${len} caracteres`, `O nome tem ${len} caracteres e passa do limite de ${rule.max}.`);
        }
        case 'min_length': {
            const len = (s.profile.description ?? '').trim().length;
            const status = statusFromThresholds(len, rule.full, rule.partial);
            return result(status, `${len} caracteres`, `A descrição tem ${len} caracteres; o ideal são ${rule.full}.`);
        }
        case 'presence': {
            const value = fieldValue(s, rule.field);
            const present = isPresent(value);
            return result(present ? 100 : 0, present ? 'preenchido' : 'vazio', present ? 'Preenchido.' : 'Este campo não está preenchido.');
        }
        case 'special_hours_current_year': {
            const year = opts.now.getUTCFullYear();
            const ok = s.profile.specialHoursYears.some((y) => y >= year);
            return result(ok ? 100 : 0, ok ? 'cadastrado' : 'nenhum', ok ? 'Há horário especial cadastrado para este ano ou os próximos.' : 'Nenhum horário especial cadastrado para este ano ou os próximos.');
        }
        case 'min_count': {
            const n = Number(fieldValue(s, rule.field)) || 0;
            const status = statusFromThresholds(n, rule.full, rule.partial);
            return result(status, `${n}`, `Há ${n} item(ns); o ideal são ${rule.full}.`);
        }
        case 'days_since': {
            const value = fieldValue(s, rule.field);
            if (!value)
                return result(0, 'nenhuma', 'Nenhuma publicação registrada.');
            const days = daysBetween(value, opts.now);
            const status = days <= rule.full ? 100 : days <= rule.partial ? 50 : 0;
            return result(status, `${days} dias atrás`, `A última publicação foi há ${days} dias.`);
        }
        case 'average': {
            const avg = s.reviews.average;
            if (avg === null)
                return result(0, '—', 'Ainda não há avaliações para calcular a média.');
            const status = statusFromThresholds(avg, rule.full, rule.partial);
            return result(status, avg.toFixed(2).replace('.', ','), `A média atual é ${avg.toFixed(2).replace('.', ',')}.`);
        }
        case 'ratio': {
            const total = s.reviews.total;
            if (total === 0)
                return result(50, '—', 'Ainda não há avaliações para analisar.');
            const numerator = Number(fieldValue(s, rule.numerator)) || 0;
            const value = pct(numerator, total);
            return result(statusFromThresholds(value, rule.full, rule.partial), `${value}%`, `${value}% das avaliações atendem ao critério.`);
        }
        case 'trend': {
            const { recent90, previous90 } = s.reviews;
            if (recent90.count < rule.minReviewsPerPeriod || previous90.count < rule.minReviewsPerPeriod || recent90.average === null || previous90.average === null) {
                return result(50, '—', 'Ainda não há avaliações suficientes para comparar períodos.');
            }
            const diff = recent90.average - previous90.average;
            const current = `${recent90.average.toFixed(2).replace('.', ',')} vs ${previous90.average.toFixed(2).replace('.', ',')}`;
            if (diff >= 0)
                return result(100, current, 'A média dos últimos 90 dias é igual ou maior que a dos 90 anteriores.');
            const status = -diff <= rule.partialDrop ? 50 : 0;
            return result(status, current, `A média caiu ${(-diff).toFixed(2).replace('.', ',')} nos últimos 90 dias.`);
        }
    }
}
// Critérios que a API pública do Google não expõe. Em perfis externos ficam fora da nota.
const PUBLIC_UNAVAILABLE_KEYS = new Set([
    'logo',
    'cover',
    'media_total',
    'media_owner',
    'media_customers',
    'videos',
    'last_owner_media',
    'last_post',
    'reviews_with_comment',
    'reviews_replied',
    'reviews_trend',
    'services',
    'opening_date',
    'special_hours',
]);
// Critérios que a consulta de informações do negócio (DataForSEO) cobre para perfis externos.
const BUSINESS_INFO_KEYS = new Set(['logo', 'cover', 'media_total']);
// Avaliações sem resposta e sem comentário, estimadas a partir da amostra das avaliações mais recentes.
const REVIEW_SAMPLE_KEYS = new Set(['reviews_replied', 'reviews_with_comment']);
function evaluateAll(config, s, opts) {
    const hasBusinessInfo = !!s.businessInfo;
    const hasReviewSample = !!s.reviewSample;
    return config.criteria
        .filter((c) => !(s.publicOnly && PUBLIC_UNAVAILABLE_KEYS.has(c.key) && !(hasBusinessInfo && BUSINESS_INFO_KEYS.has(c.key)) && !(hasReviewSample && REVIEW_SAMPLE_KEYS.has(c.key))))
        // critério que não existe para esse tipo de negócio (ex.: Serviços em restaurante/loja) fica fora da nota
        .filter((c) => !(opts.niche && c.nicheOverrides?.[opts.niche]?.notApplicable))
        .map((c) => evaluateCriterion(c, s, opts));
}

function overallScore(results, weights = {}) {
    if (results.length === 0)
        return 0;
    let weighted = 0;
    let total = 0;
    for (const r of results) {
        const w = weights[r.key] ?? 1;
        weighted += r.status * w;
        total += w;
    }
    return total === 0 ? 0 : Math.round(weighted / total);
}
function bandFor(score, config) {
    const band = config.bands.find((b) => score >= b.min && score <= b.max);
    if (!band)
        throw new Error(`Nota fora das faixas configuradas: ${score}`);
    return band;
}
function countByStatus(results) {
    return {
        weak: results.filter((r) => r.status === 0).length,
        fair: results.filter((r) => r.status === 50).length,
        good: results.filter((r) => r.status === 100).length,
    };
}

// Critérios públicos da pré-análise (perfis externos). Regras em criteria.public.json.
// Um critério sem dado (null) fica de fora da média, como no GBP Check.
const SOCIAL_OR_AGGREGATOR_DOMAINS = ['instagram.com', 'facebook.com', 'wa.me', 'api.whatsapp.com', 'linktr.ee', 'tiktok.com'];
function websiteScore(url) {
    if (!url || !url.trim())
        return 0;
    const host = url.toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
    return SOCIAL_OR_AGGREGATOR_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`)) ? 50 : 100;
}
function evaluatePublic(i) {
    const descLen = (i.description ?? '').trim().length;
    const trend = i.trend;
    const trendScore = !trend || trend.recentCount < 5 || trend.recentAvg == null || trend.overallAvg == null
        ? 50
        : trend.recentAvg <= trend.overallAvg - 0.5 ? 0 : 100;
    return [
        { key: 'business_name', score: i.name && i.name.length <= 98 ? 100 : 0 },
        { key: 'phone', score: i.phone ? 100 : 0 },
        { key: 'website', score: websiteScore(i.website) },
        { key: 'regular_hours', score: i.hoursDefined ? 100 : 0 },
        { key: 'description', score: descLen >= 120 ? 100 : descLen >= 100 ? 80 : descLen >= 1 ? 70 : 0 },
        { key: 'logo', score: i.logo ? 100 : 0 },
        { key: 'verified', score: i.verified ? 100 : 0 },
        { key: 'photos_360', score: i.photos360 == null ? null : i.photos360 >= 1 ? 100 : 0 },
        { key: 'videos', score: i.videos == null ? null : i.videos >= 3 ? 100 : i.videos >= 1 ? 50 : 0 },
        { key: 'last_owner_photo_days', score: i.lastOwnerPhotoDays == null ? null : i.lastOwnerPhotoDays <= 30 ? 100 : i.lastOwnerPhotoDays <= 60 ? 50 : 0 },
        { key: 'last_post_days', score: i.lastPostDays == null ? null : i.lastPostDays <= 30 ? 100 : 0 },
        { key: 'reviews_count', score: i.reviewsCount >= 3 ? 100 : i.reviewsCount >= 1 ? 50 : 0 },
        { key: 'reviews_average', score: i.reviewsAverage == null ? null : i.reviewsAverage >= 4.5 ? 100 : i.reviewsAverage >= 4.0 ? 50 : 0 },
        { key: 'last_review_days', score: i.lastReviewDays == null ? null : i.lastReviewDays <= 30 ? 100 : i.lastReviewDays <= 59 ? 50 : 0 },
        // 'reviews_with_comment_pct' (Avaliações com comentário) saiu da análise em 01/12/2026, a pedido do Admin
        { key: 'reviews_unanswered_pct', score: i.unansweredPct == null ? null : i.unansweredPct <= 10 ? 100 : i.unansweredPct <= 50 ? 50 : 0 },
        { key: 'reviews_trend', score: trendScore },
        { key: 'segment_top10', score: i.top10 == null ? null : i.top10 ? 100 : 0 },
        { key: 'segment_reviews_vs_avg', score: i.segmentAboveAverage == null ? null : i.segmentAboveAverage ? 100 : 0 },
        { key: 'social_networks', score: i.socialNetworks == null ? null : i.socialNetworks.length >= 1 ? 100 : 50 },
    ];
}
function publicScore(results) {
    const valid = results.filter((r) => r.score != null);
    if (valid.length === 0)
        return { score: null, band: null };
    const score = Math.round(valid.reduce((a, r) => a + r.score, 0) / valid.length);
    return { score, band: score < 60 ? 'weak' : score < 80 ? 'fair' : 'good' };
}
const PUBLIC_CRITERIA_NAMES = {
    business_name: 'Nome do negócio',
    phone: 'Telefone',
    website: 'Website',
    regular_hours: 'Horário de funcionamento',
    description: 'Descrição',
    logo: 'Logotipo',
    verified: 'Perfil verificado',
    photos_360: 'Fotos 360°',
    videos: 'Vídeos',
    last_owner_photo_days: 'Data da última foto do proprietário',
    last_post_days: 'Data da última postagem',
    reviews_count: 'Quantidade de avaliações',
    reviews_average: 'Média de avaliações',
    last_review_days: 'Data da última avaliação',
    reviews_unanswered_pct: 'Avaliações sem resposta',
    reviews_trend: 'Tendência das avaliações',
    segment_top10: 'Top 10 do segmento',
    segment_reviews_vs_avg: 'Avaliações × média do segmento',
    social_networks: 'Redes sociais',
};

const GBP_BANDS = [{"key":"weak","label":"Fraco","min":0,"max":59},{"key":"fair","label":"Razoável","min":60,"max":79},{"key":"good","label":"Bom","min":80,"max":100}];
function gbpEvaluate(criteria, snapshot, now, niche) {
  if (snapshot.publicInput) {
    const pub = publicScore(evaluatePublic(snapshot.publicInput));
    return { score: pub.score, band: pub.band === "weak" ? "weak" : pub.band === "fair" ? "fair" : "good", results: evaluatePublic(snapshot.publicInput).filter((r) => r.score != null).map((r) => ({ key: r.key, status: r.score, currentValue: null, recommendedValue: null, message: null, action: null })) };
  }
  const config = { bands: GBP_BANDS, criteria };
  const results = evaluateAll(config, snapshot, { now, niche });
  const score = overallScore(results, Object.fromEntries(criteria.map((c) => [c.key, c.weight ?? 1])));
  return { score, band: bandFor(score, config).key, results };
}
