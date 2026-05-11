CREATE OR REPLACE VIEW public.v_ai_session_summary AS
SELECT
    ts.training_session_id,
    ts.training_assignment_id,
    ts.child_id,
    ts.counselor_id,
    ts.status,
    (ts.is_completed = 1) AS is_completed_bool,
    ts.started_at,
    ts.ended_at,
    ts.total_duration_seconds,
    ts.attention_score,
    ts.memory_score,
    ts.language_score,
    ts.problem_solving_score,
    ts.focus_score,
    ts.camera_engagement_score,
    ts.task_attention_score,
    ts.final_attention_score,
    ts.attention_class AS attention_class_score,
    ts.attention_model_version,
    session_attention.avg_engagement_score AS session_avg_engagement_score,
    session_attention.focused_ratio AS session_focused_ratio,
    session_attention.wandering_ratio AS session_wandering_ratio,
    session_attention.drowsy_ratio AS session_drowsy_ratio,
    session_attention.away_ratio AS session_away_ratio,
    session_attention.avg_eye_open_score AS session_avg_eye_open_score,
    session_attention.avg_gaze_center_score AS session_avg_gaze_center_score,
    session_attention.avg_face_present_score AS session_avg_face_present_score,
    session_attention.max_away_duration_ms AS session_max_away_duration_ms,
    session_attention.total_away_duration_ms AS session_total_away_duration_ms
FROM public.training_sessions ts
LEFT JOIN LATERAL (
    SELECT *
    FROM public.training_session_attention_summaries summary
    WHERE summary.training_session_id = ts.training_session_id
      AND summary.scope_type = 'SESSION'
    ORDER BY summary.updated_at DESC NULLS LAST, summary.created_at DESC NULLS LAST
    LIMIT 1
) session_attention ON true;

CREATE OR REPLACE VIEW public.v_ai_game_summary AS
WITH problem_score_sources AS (
    SELECT
        pr.training_session_id,
        pr.session_game_id,
        COUNT(*)::bigint AS problem_count,
        COUNT(*) FILTER (WHERE pr.is_correct = 1)::bigint AS correct_count,
        COUNT(*) FILTER (WHERE pr.is_correct = 0)::bigint AS wrong_count,
        SUM(pr.duration_ms)::double precision AS total_duration_ms,
        SUM(pr.answer_change_count)::double precision AS total_answer_change_count
    FROM public.training_session_problem_results pr
    WHERE pr.result_type <> 'SPLIT_SOURCE'
      AND jsonb_typeof(pr.result_payload -> 'trials') IS DISTINCT FROM 'array'
    GROUP BY pr.training_session_id, pr.session_game_id
    UNION ALL
    SELECT
        pr.training_session_id,
        pr.session_game_id,
        COALESCE(NULLIF(pr.result_payload -> 'summary' ->> 'totalTrials', '')::bigint, 0) AS problem_count,
        COALESCE(NULLIF(pr.result_payload -> 'summary' ->> 'correctCount', '')::bigint, 0) AS correct_count,
        COALESCE(NULLIF(pr.result_payload -> 'summary' ->> 'incorrectCount', '')::bigint, 0) AS wrong_count,
        COALESCE(NULLIF(pr.result_payload -> 'summary' ->> 'durationMs', '')::double precision, 0) AS total_duration_ms,
        COALESCE(NULLIF(pr.result_payload -> 'summary' ->> 'answerChangeCount', '')::double precision, 0) AS total_answer_change_count
    FROM public.training_session_problem_results pr
    WHERE pr.result_type <> 'SPLIT_SOURCE'
      AND jsonb_typeof(pr.result_payload -> 'trials') = 'array'
),
problem_scores AS (
    SELECT
        training_session_id,
        session_game_id,
        SUM(problem_count)::bigint AS problem_count,
        SUM(correct_count)::bigint AS correct_count,
        SUM(wrong_count)::bigint AS wrong_count,
        CASE
            WHEN SUM(problem_count) = 0 THEN NULL
            ELSE SUM(total_duration_ms) / SUM(problem_count)
        END AS avg_duration_ms,
        CASE
            WHEN SUM(problem_count) = 0 THEN NULL
            ELSE SUM(total_answer_change_count) / SUM(problem_count)
        END AS avg_answer_change_count
    FROM problem_score_sources
    GROUP BY training_session_id, session_game_id
),
game_attention AS (
    SELECT
        summary.training_session_id,
        summary.session_game_id,
        AVG(summary.avg_engagement_score) AS avg_engagement_score,
        AVG(summary.focused_ratio) AS focused_ratio,
        AVG(summary.wandering_ratio) AS wandering_ratio,
        AVG(summary.drowsy_ratio) AS drowsy_ratio,
        AVG(summary.away_ratio) AS away_ratio,
        AVG(summary.avg_eye_open_score) AS avg_eye_open_score,
        AVG(summary.avg_gaze_center_score) AS avg_gaze_center_score,
        AVG(summary.avg_face_present_score) AS avg_face_present_score,
        MAX(summary.max_away_duration_ms) AS max_away_duration_ms,
        SUM(summary.total_away_duration_ms) AS total_away_duration_ms
    FROM public.training_session_attention_summaries summary
    WHERE summary.scope_type = 'GAME'
      AND summary.session_game_id IS NOT NULL
    GROUP BY summary.training_session_id, summary.session_game_id
)
SELECT
    tsg.training_session_id,
    tsg.session_game_id,
    tsg.domain_id,
    gd.domain_code,
    gd.name_ko AS domain_name,
    tsg.game_id,
    g.game_code,
    g.name_ko AS game_name,
    g.problem_model,
    tsg.game_order,
    tsg.difficulty_level_snapshot,
    tsg.status AS game_status,
    (tsg.tutorial_played = 1) AS tutorial_played_bool,
    tsg.started_at,
    tsg.ended_at,
    CASE
        WHEN tsg.started_at IS NOT NULL AND tsg.ended_at IS NOT NULL
            THEN (EXTRACT(EPOCH FROM (tsg.ended_at - tsg.started_at)) * 1000)::integer
        ELSE NULL
    END AS game_duration_ms,
    tsg.game_score,
    tsg.game_average_focus_score,
    COALESCE(problem_scores.problem_count, 0)::integer AS problem_count,
    COALESCE(problem_scores.correct_count, 0)::integer AS correct_count,
    COALESCE(problem_scores.wrong_count, 0)::integer AS wrong_count,
    CASE
        WHEN COALESCE(problem_scores.problem_count, 0) = 0 THEN NULL
        ELSE problem_scores.correct_count::real / problem_scores.problem_count::real
    END AS accuracy_rate,
    problem_scores.avg_duration_ms,
    problem_scores.avg_answer_change_count,
    tsg.game_score AS avg_game_score,
    tsg.game_average_focus_score AS avg_focus_score,
    game_attention.avg_engagement_score,
    game_attention.focused_ratio,
    game_attention.wandering_ratio,
    game_attention.drowsy_ratio,
    game_attention.away_ratio,
    game_attention.avg_eye_open_score,
    game_attention.avg_gaze_center_score,
    game_attention.avg_face_present_score,
    game_attention.max_away_duration_ms,
    game_attention.total_away_duration_ms,
    tsg.game_attention_class,
    tsg.game_attention_confidence
FROM public.training_session_games tsg
LEFT JOIN public.game_domains gd
    ON gd.domain_id = tsg.domain_id
LEFT JOIN public.games g
    ON g.game_id = tsg.game_id
LEFT JOIN problem_scores
    ON problem_scores.session_game_id = tsg.session_game_id
LEFT JOIN game_attention
    ON game_attention.session_game_id = tsg.session_game_id;

CREATE OR REPLACE VIEW public.v_ai_domain_summary AS
SELECT
    game_summary.training_session_id,
    game_summary.domain_id,
    game_summary.domain_code,
    game_summary.domain_name,
    COUNT(*)::integer AS game_count,
    COUNT(*) FILTER (WHERE UPPER(COALESCE(game_summary.game_status, '')) = 'COMPLETED')::integer AS completed_game_count,
    SUM(game_summary.problem_count)::integer AS problem_count,
    SUM(game_summary.correct_count)::integer AS correct_count,
    SUM(game_summary.wrong_count)::integer AS wrong_count,
    CASE
        WHEN SUM(game_summary.problem_count) = 0 THEN NULL
        ELSE SUM(game_summary.correct_count)::real / SUM(game_summary.problem_count)::real
    END AS accuracy_rate,
    AVG(game_summary.avg_duration_ms) AS avg_duration_ms,
    AVG(game_summary.avg_answer_change_count) AS avg_answer_change_count,
    AVG(game_summary.avg_game_score) AS avg_game_score,
    AVG(game_summary.avg_focus_score) AS avg_focus_score,
    AVG(game_summary.avg_engagement_score) AS avg_engagement_score,
    AVG(game_summary.focused_ratio) AS focused_ratio,
    AVG(game_summary.wandering_ratio) AS wandering_ratio,
    AVG(game_summary.drowsy_ratio) AS drowsy_ratio,
    AVG(game_summary.away_ratio) AS away_ratio,
    AVG(game_summary.avg_eye_open_score) AS avg_eye_open_score,
    AVG(game_summary.avg_gaze_center_score) AS avg_gaze_center_score,
    AVG(game_summary.avg_face_present_score) AS avg_face_present_score,
    MAX(game_summary.max_away_duration_ms) AS max_away_duration_ms,
    SUM(game_summary.total_away_duration_ms) AS total_away_duration_ms
FROM public.v_ai_game_summary game_summary
GROUP BY
    game_summary.training_session_id,
    game_summary.domain_id,
    game_summary.domain_code,
    game_summary.domain_name;

CREATE TABLE IF NOT EXISTS public.training_session_ai_input_summaries (
    ai_input_summary_id BIGSERIAL PRIMARY KEY,
    training_session_id INTEGER NOT NULL REFERENCES public.training_sessions(training_session_id),
    input_json JSONB NOT NULL,
    input_hash VARCHAR(64) NOT NULL,
    report_version VARCHAR(30) NOT NULL DEFAULT 'v1',
    prompt_version VARCHAR(30) NOT NULL DEFAULT 'v1',
    created_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_input_summaries_session
ON public.training_session_ai_input_summaries(training_session_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_ai_input_summaries_hash
ON public.training_session_ai_input_summaries(training_session_id, input_hash, report_version, prompt_version);

CREATE TABLE IF NOT EXISTS public.training_session_ai_reports (
    ai_report_id BIGSERIAL PRIMARY KEY,
    training_session_id INTEGER NOT NULL REFERENCES public.training_sessions(training_session_id),
    ai_input_summary_id BIGINT NOT NULL REFERENCES public.training_session_ai_input_summaries(ai_input_summary_id),
    status VARCHAR(30) NOT NULL,
    overall_summary TEXT,
    overall_strengths JSONB,
    overall_weaknesses JSONB,
    counselor_recommendation TEXT,
    model_provider VARCHAR(50),
    model_name VARCHAR(100),
    report_version VARCHAR(30) NOT NULL DEFAULT 'v1',
    prompt_version VARCHAR(30) NOT NULL DEFAULT 'v1',
    raw_response_json JSONB,
    error_message TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT now(),
    updated_at TIMESTAMP NOT NULL DEFAULT now(),
    CONSTRAINT chk_ai_report_status
        CHECK (status IN ('RUNNING', 'COMPLETED', 'FAILED'))
);

CREATE INDEX IF NOT EXISTS idx_ai_reports_session
ON public.training_session_ai_reports(training_session_id);

CREATE INDEX IF NOT EXISTS idx_ai_reports_status
ON public.training_session_ai_reports(status);

CREATE UNIQUE INDEX IF NOT EXISTS uq_ai_reports_completed_once
ON public.training_session_ai_reports(training_session_id, report_version, prompt_version)
WHERE status = 'COMPLETED';

CREATE TABLE IF NOT EXISTS public.training_session_ai_domain_reports (
    ai_domain_report_id BIGSERIAL PRIMARY KEY,
    ai_report_id BIGINT NOT NULL REFERENCES public.training_session_ai_reports(ai_report_id) ON DELETE CASCADE,
    training_session_id INTEGER NOT NULL REFERENCES public.training_sessions(training_session_id),
    domain_id INTEGER NOT NULL REFERENCES public.game_domains(domain_id),
    domain_code VARCHAR(100) NOT NULL,
    domain_name VARCHAR(100) NOT NULL,
    domain_summary TEXT,
    strength_points JSONB,
    weakness_points JSONB,
    observed_patterns JSONB,
    recommendation TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_domain_reports_report
ON public.training_session_ai_domain_reports(ai_report_id);

CREATE INDEX IF NOT EXISTS idx_ai_domain_reports_session
ON public.training_session_ai_domain_reports(training_session_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_ai_domain_reports_once
ON public.training_session_ai_domain_reports(ai_report_id, domain_code);
