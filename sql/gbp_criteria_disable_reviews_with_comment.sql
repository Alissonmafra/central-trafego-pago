-- 01/12/2026: Admin pediu para tirar "Avaliações com comentário" da análise do GMN.
UPDATE gbp_criteria SET active = false, updated_at = now() WHERE key = 'reviews_with_comment';
