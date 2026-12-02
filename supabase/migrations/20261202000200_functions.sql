-- Server-side logic: tokenizing, Counter Check, teller actions, decisions, detection writes.

-- Scoring -----------------------------------------------------------------------

create function public.tier_for(score integer)
returns public.tier language sql stable set search_path = '' as $$
  select case
    when score >= (t ->> 'review')::int then 'Review'::public.tier
    when score >= (t ->> 'watch')::int then 'Watch'::public.tier
    else 'Low'::public.tier
  end
  from (select coalesce((select value from public.config where key = 'tiers'), '{"watch":30,"review":60}') as t) cfg
$$;

-- The one place an effective score is computed: rule points plus human boosts.
create function private.rescore_cluster()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.score := least(100, new.base_score + new.boost);
  new.tier := public.tier_for(new.score);
  new.updated_at := now();
  return new;
end $$;

create trigger clusters_rescore before insert or update on public.clusters
  for each row execute function private.rescore_cluster();

create function private.feedback_config()
returns jsonb language sql stable set search_path = '' as $$
  select coalesce((select value from public.config where key = 'feedback'), '{"boost":15,"flagExpiryDays":30}')
$$;

-- Tokenizing --------------------------------------------------------------------

-- Must stay identical to normalizeId() in lib/detect/normalize.ts.
create function public.normalize_id(raw text)
returns text language sql immutable set search_path = '' as $$
  select upper(regexp_replace(coalesce(raw, ''), '[^a-zA-Z0-9]', '', 'g'))
$$;

create function private.tokenize(raw text)
returns text language plpgsql stable security definer set search_path = '' as $$
declare
  id text := public.normalize_id(raw);
  secret text;
begin
  if id = '' then raise exception 'Receiver ID is empty' using errcode = '22023'; end if;
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'token_hmac_key';
  if secret is null then raise exception 'Token key is not configured'; end if;
  return encode(extensions.hmac(id, secret, 'sha256'), 'hex');
end $$;

-- Counter Check -----------------------------------------------------------------

-- What a teller may see: tier, up to two reasons, advice, investigator status. Nothing else.
create function private.counter_result(c public.clusters)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  shown public.tier;
  reasons text[];
begin
  if c.id is null then
    return jsonb_build_object('found', false, 'tier', 'Low', 'status', null, 'reasons', '[]'::jsonb,
      'advice', 'No pattern on file. Proceed with the standard ID check.');
  end if;

  shown := case
    when c.status = 'Confirmed' then 'Review'
    when c.flag_expires_at is not null and c.flag_expires_at < now() then 'Low'
    else c.tier
  end;

  reasons := array_remove(array[
    case when c.status = 'Confirmed' then 'Linked to a case an investigator has confirmed' end
  ], null)
  || array(select reason from public.rule_hits where cluster_id = c.id order by points desc, rule)
  || array_remove(array[case when c.escalated then 'Flagged by a teller at the counter' end], null);

  return jsonb_build_object(
    'found', true,
    'tier', shown,
    'status', c.status,
    'reasons', to_jsonb(reasons[1:2]),
    'advice', case shown
      when 'Review' then 'Ask for a second valid ID and call your supervisor before releasing. Do not mention this alert to the customer.'
      when 'Watch' then 'Do a neutral second ID check before releasing. Escalate if anything feels off.'
      else 'No strong pattern. Proceed with the standard ID check.'
    end);
end $$;

create function public.counter_check(raw_id text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  tok text;
  c public.clusters;
begin
  if not public.has_role('teller', 'investigator', 'admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  tok := private.tokenize(raw_id);
  select * into c from public.clusters where tok = any (receiver_tokens) limit 1;
  return private.counter_result(c);
end $$;

-- Cleared logs only. Escalate and Hold tag the cluster, raise its score and renew the flag.
-- An unknown receiver gets a new human-flagged cluster, using the same ID scheme as clusterId().
create function public.counter_action(raw_id text, act public.teller_action, note text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  me public.profiles;
  tok text;
  cfg jsonb := private.feedback_config();
  c public.clusters;
begin
  select * into me from public.profiles where user_id = auth.uid();
  if me.role is null or me.role not in ('teller', 'admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  tok := private.tokenize(raw_id);
  select * into c from public.clusters where tok = any (receiver_tokens) limit 1;

  if act <> 'Cleared' then
    if c.id is null then
      insert into public.clusters (id, receiver_tokens, human_flagged)
      values ('C-' || left(encode(extensions.digest(tok, 'sha256'), 'hex'), 8), array[tok], true)
      returning * into c;
    end if;

    update public.clusters set
      boost = boost + (cfg ->> 'boost')::int,
      escalated = true,
      human_flagged = human_flagged or tier = 'Low',
      flag_expires_at = now() + make_interval(days => (cfg ->> 'flagExpiryDays')::int)
    where id = c.id
    returning * into c;
  end if;

  insert into public.counter_actions (cluster_id, branch_id, user_id, action, note)
  values (c.id, me.branch_id, auth.uid(), act, nullif(left(trim(note), 140), ''));

  return private.counter_result(c);
end $$;

-- Investigator decision ---------------------------------------------------------

create function public.record_decision(
  p_cluster_id text, p_status public.case_status, p_fraud_type text, p_peso_loss numeric, p_note text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.has_role('investigator', 'admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  update public.clusters set status = p_status, fraud_type = p_fraud_type, peso_loss = p_peso_loss
  where id = p_cluster_id;
  if not found then raise exception 'Cluster % not found', p_cluster_id using errcode = 'P0002'; end if;

  insert into public.case_reviews (cluster_id, investigator_id, status, fraud_type, peso_loss, note)
  values (p_cluster_id, auth.uid(), p_status, p_fraud_type, p_peso_loss, p_note);

  insert into public.audit_log (user_id, action, object)
  values (auth.uid(), 'decision:' || p_status, p_cluster_id);
end $$;

-- Detection write (service role only) -------------------------------------------

-- Replaces rule output in one transaction while keeping human input
-- (boosts, escalations, decisions) attached to the same stable cluster IDs.
create function public.apply_detection(results jsonb, run_by uuid default null)
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare
  expiry int := (private.feedback_config() ->> 'flagExpiryDays')::int;
  ids text[] := array(select r ->> 'id' from jsonb_array_elements(results) r);
begin
  delete from public.clusters
  where not (id = any (ids)) and not human_flagged and not escalated and status is null;

  insert into public.clusters (id, receiver_tokens, base_score, stats)
  select r ->> 'id',
         array(select jsonb_array_elements_text(r -> 'receiverTokens')),
         (r ->> 'score')::int,
         r -> 'stats'
  from jsonb_array_elements(results) r
  on conflict (id) do update
    set receiver_tokens = excluded.receiver_tokens, base_score = excluded.base_score, stats = excluded.stats;

  -- Cleared flags are not renewed, so they expire.
  update public.clusters set flag_expires_at = now() + make_interval(days => expiry)
  where id = any (ids) and tier <> 'Low' and status is distinct from 'Cleared';

  delete from public.rule_hits where cluster_id = any (ids);
  insert into public.rule_hits (cluster_id, rule, points, reason)
  select r ->> 'id', h ->> 'rule', (h ->> 'points')::int, h ->> 'reason'
  from jsonb_array_elements(results) r, jsonb_array_elements(r -> 'hits') h;

  insert into public.audit_log (user_id, action, object)
  values (run_by, 'detection_run', cardinality(ids) || ' clusters');

  return cardinality(ids);
end $$;

create function public.set_token_key(new_key text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  existing uuid := (select id from vault.secrets where name = 'token_hmac_key');
begin
  if existing is null then
    perform vault.create_secret(new_key, 'token_hmac_key', 'HMAC key for receiver tokens');
  else
    perform vault.update_secret(existing, new_key);
  end if;
end $$;

-- Grants: nothing is callable without signing in ---------------------------------

revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on function
  public.has_role, public.tier_for, public.normalize_id, public.counter_check,
  public.counter_action, public.record_decision, public.apply_detection, public.set_token_key
  from public, anon;

grant execute on function
  public.has_role, public.tier_for, public.normalize_id,
  public.counter_check, public.counter_action, public.record_decision
  to authenticated;
revoke execute on function public.apply_detection, public.set_token_key from authenticated;
grant execute on function public.apply_detection, public.set_token_key to service_role;
