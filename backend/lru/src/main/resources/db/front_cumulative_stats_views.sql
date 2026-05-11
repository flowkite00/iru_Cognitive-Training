CREATE OR REPLACE VIEW public.v_front_trial_facts AS
WITH direct_results AS (
    SELECT
        ts.child_id,
        pr.training_session_id,
        pr.session_game_id,
        tsg.domain_id,
        gd.domain_code,
        gd.name_ko AS domain_name,
        tsg.game_id,
        g.game_code,
        g.name_ko AS game_name,
        COALESCE(pr.order_no, 1) AS trial_order_no,
        pr.problem_result_id,
        pr.problem_id,
        COALESCE(
            NULLIF(pr.result_payload ->> 'difficultyLevel', '')::integer,
            tsg.difficulty_level_snapshot,
            p.difficulty_level
        ) AS difficulty_level,
        (pr.is_correct = 1) AS is_correct_bool,
        pr.started_at,
        pr.submitted_at,
        COALESCE(
            NULLIF(pr.result_payload ->> 'responseTimeMs', '')::integer,
            NULLIF(pr.result_payload ->> 'reactionTimeMs', '')::integer,
            NULLIF(pr.result_payload ->> 'durationMs', '')::integer,
            pr.duration_ms,
            CASE
                WHEN pr.started_at IS NOT NULL AND pr.submitted_at IS NOT NULL
                    THEN (EXTRACT(EPOCH FROM (pr.submitted_at - pr.started_at)) * 1000)::integer
                ELSE NULL
            END
        ) AS duration_ms,
        COALESCE(
            NULLIF(pr.result_payload ->> 'responseTimeMs', '')::integer,
            NULLIF(pr.result_payload ->> 'reactionTimeMs', '')::integer,
            NULLIF(pr.result_payload ->> 'durationMs', '')::integer,
            pr.duration_ms,
            CASE
                WHEN pr.started_at IS NOT NULL AND pr.submitted_at IS NOT NULL
                    THEN (EXTRACT(EPOCH FROM (pr.submitted_at - pr.started_at)) * 1000)::integer
                ELSE NULL
            END
        ) AS reaction_time_ms,
        COALESCE(pr.answer_change_count, NULLIF(pr.result_payload ->> 'answerChangeCount', '')::integer) AS answer_change_count,
        problem_attention.avg_engagement_score AS eye_tracker_focus_score,
        pr.camera_engagement_score,
        COALESCE(problem_attention.attention_state, pr.attention_state) AS attention_state,
        (pr.head_away_flag = 1) AS head_away_flag,
        ts.started_at AS session_started_at,
        ts.ended_at AS session_ended_at,
        tsg.started_at AS game_started_at,
        tsg.ended_at AS game_ended_at,
        tsg.game_order,
        tsg.status AS game_status
    FROM public.training_session_problem_results pr
    JOIN public.training_session_games tsg
        ON tsg.session_game_id = pr.session_game_id
    JOIN public.training_sessions ts
        ON ts.training_session_id = COALESCE(pr.training_session_id, tsg.training_session_id)
    LEFT JOIN public.game_domains gd
        ON gd.domain_id = tsg.domain_id
    LEFT JOIN public.games g
        ON g.game_id = tsg.game_id
    LEFT JOIN public.problems p
        ON p.problem_id = pr.problem_id
    LEFT JOIN LATERAL (
        SELECT
            AVG(summary.avg_engagement_score) AS avg_engagement_score,
            MAX(summary.scope_type) AS scope_type,
            MAX(CASE
                WHEN summary.away_ratio >= GREATEST(
                    COALESCE(summary.focused_ratio, 0),
                    COALESCE(summary.wandering_ratio, 0),
                    COALESCE(summary.drowsy_ratio, 0)
                ) THEN 'AWAY'
                WHEN summary.drowsy_ratio >= GREATEST(
                    COALESCE(summary.focused_ratio, 0),
                    COALESCE(summary.wandering_ratio, 0),
                    COALESCE(summary.away_ratio, 0)
                ) THEN 'DROWSY'
                WHEN summary.wandering_ratio >= GREATEST(
                    COALESCE(summary.focused_ratio, 0),
                    COALESCE(summary.drowsy_ratio, 0),
                    COALESCE(summary.away_ratio, 0)
                ) THEN 'WANDERING'
                ELSE 'FOCUSED'
            END) AS attention_state
        FROM public.training_session_attention_summaries summary
        WHERE summary.problem_result_id = pr.problem_result_id
    ) problem_attention ON true
    WHERE pr.result_type <> 'SPLIT_SOURCE'
      AND jsonb_typeof(pr.result_payload -> 'trials') IS DISTINCT FROM 'array'
),
legacy_trial_results AS (
    SELECT
        ts.child_id,
        pr.training_session_id,
        pr.session_game_id,
        tsg.domain_id,
        gd.domain_code,
        gd.name_ko AS domain_name,
        tsg.game_id,
        g.game_code,
        g.name_ko AS game_name,
        COALESCE(NULLIF(trial.trial_payload ->> 'orderNo', '')::integer, trial.ordinality::integer) AS trial_order_no,
        pr.problem_result_id,
        COALESCE(NULLIF(trial.trial_payload ->> 'problemId', '')::integer, pr.problem_id) AS problem_id,
        COALESCE(
            NULLIF(trial.trial_payload ->> 'difficultyLevel', '')::integer,
            NULLIF(pr.result_payload ->> 'difficultyLevel', '')::integer,
            tsg.difficulty_level_snapshot,
            p.difficulty_level
        ) AS difficulty_level,
        COALESCE(NULLIF(trial.trial_payload ->> 'isCorrect', '')::boolean, false) AS is_correct_bool,
        COALESCE(
            NULLIF(trial.trial_payload ->> 'orderStartedAt', '')::timestamptz::timestamp,
            pr.started_at
        ) AS started_at,
        COALESCE(
            NULLIF(trial.trial_payload ->> 'orderSubmittedAt', '')::timestamptz::timestamp,
            pr.submitted_at
        ) AS submitted_at,
        COALESCE(
            NULLIF(trial.trial_payload ->> 'responseTimeMs', '')::integer,
            NULLIF(trial.trial_payload ->> 'reactionTimeMs', '')::integer,
            NULLIF(trial.trial_payload ->> 'durationMs', '')::integer,
            pr.duration_ms
        ) AS duration_ms,
        COALESCE(
            NULLIF(trial.trial_payload ->> 'responseTimeMs', '')::integer,
            NULLIF(trial.trial_payload ->> 'reactionTimeMs', '')::integer,
            NULLIF(trial.trial_payload ->> 'durationMs', '')::integer,
            pr.duration_ms
        ) AS reaction_time_ms,
        COALESCE(
            NULLIF(trial.trial_payload ->> 'answerChangeCount', '')::integer,
            pr.answer_change_count
        ) AS answer_change_count,
        NULL::real AS eye_tracker_focus_score,
        pr.camera_engagement_score,
        pr.attention_state,
        (pr.head_away_flag = 1) AS head_away_flag,
        ts.started_at AS session_started_at,
        ts.ended_at AS session_ended_at,
        tsg.started_at AS game_started_at,
        tsg.ended_at AS game_ended_at,
        tsg.game_order,
        tsg.status AS game_status
    FROM public.training_session_problem_results pr
    JOIN public.training_session_games tsg
        ON tsg.session_game_id = pr.session_game_id
    JOIN public.training_sessions ts
        ON ts.training_session_id = COALESCE(pr.training_session_id, tsg.training_session_id)
    LEFT JOIN public.game_domains gd
        ON gd.domain_id = tsg.domain_id
    LEFT JOIN public.games g
        ON g.game_id = tsg.game_id
    LEFT JOIN public.problems p
        ON p.problem_id = pr.problem_id
    CROSS JOIN LATERAL jsonb_array_elements(pr.result_payload -> 'trials')
        WITH ORDINALITY AS trial(trial_payload, ordinality)
    WHERE pr.result_type <> 'SPLIT_SOURCE'
      AND jsonb_typeof(pr.result_payload -> 'trials') = 'array'
)
SELECT
    child_id,
    training_session_id,
    session_game_id,
    domain_id,
    domain_code,
    domain_name,
    game_id,
    game_code,
    game_name,
    trial_order_no,
    problem_result_id,
    problem_id,
    difficulty_level,
    is_correct_bool,
    duration_ms,
    reaction_time_ms,
    (reaction_time_ms <= 200) AS is_fast_200ms,
    answer_change_count,
    attention_state,
    eye_tracker_focus_score,
    camera_engagement_score,
    head_away_flag,
    started_at,
    submitted_at,
    session_started_at,
    session_ended_at,
    game_started_at,
    game_ended_at,
    game_order,
    game_status
FROM direct_results
UNION ALL
SELECT
    child_id,
    training_session_id,
    session_game_id,
    domain_id,
    domain_code,
    domain_name,
    game_id,
    game_code,
    game_name,
    trial_order_no,
    problem_result_id,
    problem_id,
    difficulty_level,
    is_correct_bool,
    duration_ms,
    reaction_time_ms,
    (reaction_time_ms <= 200) AS is_fast_200ms,
    answer_change_count,
    attention_state,
    eye_tracker_focus_score,
    camera_engagement_score,
    head_away_flag,
    started_at,
    submitted_at,
    session_started_at,
    session_ended_at,
    game_started_at,
    game_ended_at,
    game_order,
    game_status
FROM legacy_trial_results;

CREATE OR REPLACE VIEW public.v_front_child_round_game_stats AS
WITH grouped AS (
    SELECT
        fact.child_id,
        fact.training_session_id,
        fact.session_game_id,
        fact.domain_id,
        fact.domain_code,
        fact.domain_name,
        fact.game_id,
        fact.game_code,
        fact.game_name,
        fact.game_order,
        fact.session_started_at,
        fact.session_ended_at,
        fact.game_started_at,
        fact.game_ended_at,
        fact.game_status,
        MIN(fact.difficulty_level) AS min_difficulty_level,
        MAX(fact.difficulty_level) AS max_difficulty_level,
        COUNT(*)::integer AS problem_count,
        COUNT(*) FILTER (WHERE fact.is_correct_bool)::integer AS correct_count,
        COUNT(*) FILTER (WHERE NOT fact.is_correct_bool)::integer AS wrong_count,
        CASE
            WHEN COUNT(*) = 0 THEN NULL
            ELSE COUNT(*) FILTER (WHERE fact.is_correct_bool)::real / COUNT(*)::real
        END AS accuracy_rate,
        CASE
            WHEN COUNT(*) = 0 THEN NULL
            ELSE COUNT(*) FILTER (WHERE fact.is_correct_bool)::real * 100.0 / COUNT(*)::real
        END AS accuracy_percent,
        COALESCE(
            AVG(fact.eye_tracker_focus_score),
            AVG(game_attention.avg_engagement_score)
        ) AS avg_focus_score,
        AVG(fact.reaction_time_ms) AS avg_reaction_ms,
        AVG(fact.answer_change_count) AS avg_answer_change_count,
        COUNT(*) FILTER (WHERE fact.is_fast_200ms)::integer AS fast_200ms_count,
        COUNT(*) FILTER (WHERE fact.attention_state = 'AWAY' OR fact.head_away_flag)::integer AS away_count,
        COUNT(*) FILTER (WHERE fact.attention_state IN ('AWAY', 'WANDERING', 'DROWSY') OR fact.head_away_flag)::integer AS focus_lapse_count,
        AVG(game_attention.focused_ratio) AS focused_ratio,
        AVG(game_attention.wandering_ratio) AS wandering_ratio,
        AVG(game_attention.drowsy_ratio) AS drowsy_ratio,
        AVG(game_attention.away_ratio) AS away_ratio
    FROM public.v_front_trial_facts fact
    LEFT JOIN public.training_session_attention_summaries game_attention
        ON game_attention.session_game_id = fact.session_game_id
       AND game_attention.scope_type = 'GAME'
    GROUP BY
        fact.child_id,
        fact.training_session_id,
        fact.session_game_id,
        fact.domain_id,
        fact.domain_code,
        fact.domain_name,
        fact.game_id,
        fact.game_code,
        fact.game_name,
        fact.game_order,
        fact.session_started_at,
        fact.session_ended_at,
        fact.game_started_at,
        fact.game_ended_at,
        fact.game_status
)
SELECT
    child_id,
    ROW_NUMBER() OVER (
        PARTITION BY child_id, game_id
        ORDER BY COALESCE(game_ended_at, session_ended_at, game_started_at, session_started_at), training_session_id, session_game_id
    )::integer AS round_no,
    training_session_id,
    session_game_id,
    domain_id,
    domain_code,
    domain_name,
    game_id,
    game_code,
    game_name,
    game_order,
    session_started_at,
    session_ended_at,
    game_started_at,
    game_ended_at,
    CASE
        WHEN min_difficulty_level = max_difficulty_level THEN min_difficulty_level::text
        ELSE min_difficulty_level::text || '~' || max_difficulty_level::text
    END AS difficulty_label,
    min_difficulty_level AS difficulty_level,
    min_difficulty_level,
    max_difficulty_level,
    game_status,
    problem_count,
    correct_count,
    wrong_count,
    accuracy_rate,
    accuracy_percent,
    avg_focus_score,
    avg_reaction_ms,
    avg_answer_change_count,
    fast_200ms_count,
    away_count,
    focus_lapse_count,
    focused_ratio,
    wandering_ratio,
    drowsy_ratio,
    away_ratio
FROM grouped;

CREATE OR REPLACE VIEW public.v_front_child_round_domain_stats AS
WITH grouped AS (
    SELECT
        game_stats.child_id,
        game_stats.training_session_id,
        game_stats.domain_id,
        game_stats.domain_code,
        game_stats.domain_name,
        MIN(game_stats.session_started_at) AS session_started_at,
        MAX(game_stats.session_ended_at) AS session_ended_at,
        COUNT(*)::integer AS game_count,
        COUNT(*) FILTER (WHERE UPPER(COALESCE(game_stats.game_status, '')) = 'COMPLETED')::integer AS completed_game_count,
        SUM(game_stats.problem_count)::integer AS problem_count,
        SUM(game_stats.correct_count)::integer AS correct_count,
        SUM(game_stats.wrong_count)::integer AS wrong_count,
        CASE
            WHEN SUM(game_stats.problem_count) = 0 THEN NULL
            ELSE SUM(game_stats.correct_count)::real / SUM(game_stats.problem_count)::real
        END AS accuracy_rate,
        CASE
            WHEN SUM(game_stats.problem_count) = 0 THEN NULL
            ELSE SUM(game_stats.correct_count)::real * 100.0 / SUM(game_stats.problem_count)::real
        END AS accuracy_percent,
        AVG(game_stats.avg_focus_score) AS avg_focus_score,
        AVG(game_stats.avg_reaction_ms) AS avg_reaction_ms,
        AVG(game_stats.avg_answer_change_count) AS avg_answer_change_count,
        SUM(game_stats.fast_200ms_count)::integer AS fast_200ms_count,
        SUM(game_stats.away_count)::integer AS away_count,
        SUM(game_stats.focus_lapse_count)::integer AS focus_lapse_count,
        AVG(game_stats.focused_ratio) AS focused_ratio,
        AVG(game_stats.wandering_ratio) AS wandering_ratio,
        AVG(game_stats.drowsy_ratio) AS drowsy_ratio,
        AVG(game_stats.away_ratio) AS away_ratio,
        MIN(game_stats.min_difficulty_level) AS min_difficulty_level,
        MAX(game_stats.max_difficulty_level) AS max_difficulty_level
    FROM public.v_front_child_round_game_stats game_stats
    GROUP BY
        game_stats.child_id,
        game_stats.training_session_id,
        game_stats.domain_id,
        game_stats.domain_code,
        game_stats.domain_name
)
SELECT
    child_id,
    ROW_NUMBER() OVER (
        PARTITION BY child_id, domain_id
        ORDER BY COALESCE(session_ended_at, session_started_at), training_session_id
    )::integer AS round_no,
    training_session_id,
    domain_id,
    domain_code,
    domain_name,
    session_started_at,
    session_ended_at,
    game_count,
    completed_game_count,
    problem_count,
    correct_count,
    wrong_count,
    accuracy_rate,
    accuracy_percent,
    avg_focus_score,
    avg_reaction_ms,
    avg_answer_change_count,
    fast_200ms_count,
    away_count,
    focus_lapse_count,
    focused_ratio,
    wandering_ratio,
    drowsy_ratio,
    away_ratio,
    min_difficulty_level,
    max_difficulty_level,
    CASE
        WHEN min_difficulty_level = max_difficulty_level THEN min_difficulty_level::text
        ELSE min_difficulty_level::text || '~' || max_difficulty_level::text
    END AS difficulty_label
FROM grouped;

CREATE OR REPLACE VIEW public.v_front_child_difficulty_boundaries AS
SELECT
    child_id,
    domain_id,
    domain_code,
    game_id,
    game_code,
    difficulty_level,
    MIN(round_no)::integer AS started_round_no,
    (ARRAY_AGG(training_session_id ORDER BY round_no, training_session_id))[1] AS started_training_session_id,
    MIN(COALESCE(game_started_at, session_started_at)) AS started_at
FROM public.v_front_child_round_game_stats
WHERE difficulty_level IS NOT NULL
GROUP BY
    child_id,
    domain_id,
    domain_code,
    game_id,
    game_code,
    difficulty_level
UNION ALL
SELECT
    domain_stats.child_id,
    domain_stats.domain_id,
    domain_stats.domain_code,
    NULL::integer AS game_id,
    NULL::varchar AS game_code,
    levels.difficulty_level,
    MIN(domain_stats.round_no)::integer AS started_round_no,
    (ARRAY_AGG(domain_stats.training_session_id ORDER BY domain_stats.round_no, domain_stats.training_session_id))[1] AS started_training_session_id,
    MIN(domain_stats.session_started_at) AS started_at
FROM public.v_front_child_round_domain_stats domain_stats
CROSS JOIN LATERAL generate_series(domain_stats.min_difficulty_level, domain_stats.max_difficulty_level) AS levels(difficulty_level)
WHERE domain_stats.min_difficulty_level IS NOT NULL
  AND domain_stats.max_difficulty_level IS NOT NULL
GROUP BY
    domain_stats.child_id,
    domain_stats.domain_id,
    domain_stats.domain_code,
    levels.difficulty_level;
