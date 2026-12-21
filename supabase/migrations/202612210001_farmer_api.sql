-- Install after the platform schema. Only the server connection may invoke this.
create schema if not exists vignan;
revoke all on schema vignan from public, anon, authenticated;
create or replace function vignan.farmer_api(token_hash text, op text, body jsonb, item_id bigint)
returns jsonb language plpgsql security invoker set search_path = pg_catalog as $$
declare
  account public.accounts%rowtype;
  rec public.items%rowtype;
  category text;
  result jsonb;
  limit_count integer;
  ts text := to_char(clock_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"+00:00"');
begin
  if op = 'POST logout' then
    delete from public.tickets where token=token_hash and purpose='session';
    return '{"done":true}';
  end if;
  select a.* into account from public.accounts a join public.tickets t on t.uid=a.id
    where t.token=token_hash and t.purpose='session' and t.expires>extract(epoch from clock_timestamp())
    for update of a;
  if not found then raise exception using errcode='VA401'; end if;

  if op='PUT farm' then
    update public.accounts set farm=body || jsonb_build_object('updated',ts)
      where id=account.id returning * into account;
  elsif op='PUT profile' then
    update public.accounts set name=body->>'name',
      farm=case when jsonb_typeof(farm::jsonb)='object' and body->>'village'<>''
        then farm::jsonb || jsonb_build_object('village',body->>'village','updated',ts)
        else farm::jsonb end where id=account.id returning * into account;
  end if;
  if op in ('GET me','PUT farm','PUT profile') then
    return jsonb_build_object('id',account.id,'name',account.name,'email',account.email,
      'role',account.role,'farm',account.farm,'key',account.key);
  elsif op='GET prefs' then
    select data into result from public.items where owner=account.id and kind='prefs' order by id limit 1;
    return coalesce(result,'{"pinned":[],"unit":"kg"}');
  elsif op in ('PUT prefs','PUT ledger/acres') then
    category := case when op='PUT prefs' then 'prefs' else 'ledgerset' end;
    update public.items set data=body where owner=account.id and kind=category;
    if not found then
      insert into public.items(owner,kind,data,at) values(account.id,category,body,ts);
    end if;
    return body;
  elsif op='POST notices/read' then
    update public.items set state='read' where owner=account.id and kind='notice' and state='new';
    return '{"done":true}';
  elsif op in ('GET notices','GET market/alerts') then
    category := case when op='GET notices' then 'notice' else 'pricealert' end;
    select coalesce(jsonb_agg(data::jsonb || jsonb_build_object('id',id,'at',at,'state',state) order by id desc),'[]'),
      count(*) filter(where state='new') into result,limit_count from
      (select * from public.items where owner=account.id and kind=category order by id desc
        limit case when category='notice' then 30 end) q;
    if category='notice' then return jsonb_build_object('items',result,'unread',limit_count); end if;
    return result;
  elsif op='GET ledger' then
    with entries as (
      select id, data::jsonb || jsonb_build_object('id',id,'state',state,'at',at) as entry
      from public.items where kind='ledger' and owner=account.id
    ), season as (
      select entry->>'kind' as typ, (entry->>'amount')::numeric as amount, left(entry->>'day',7) as month
      from entries where entry->>'day'>=coalesce(account.farm->>'sowing','')
    ), totals as (
      select coalesce(sum(amount) filter(where typ='income'),0) income,
        coalesce(sum(amount) filter(where typ='expense'),0) expense,
        (select (data->>'acres')::numeric from public.items where owner=account.id and kind='ledgerset' limit 1) acres
      from season
    )
    select jsonb_build_object('income',income,'expense',expense,'profit',income-expense,'acres',acres,
      'per_acre',round(((income-expense)/nullif(acres,0))::double precision),'since',account.farm->>'sowing',
      'entries',coalesce((select jsonb_agg(entry order by id desc) from (select * from entries order by id desc limit 200) e),'[]'),
      'months',coalesce((select jsonb_agg(to_jsonb(m) order by month) from
        (select month,sum(amount) amount from season where typ='expense' group by month) m),'[]'))
      into result from totals;
    return result;
  elsif op in ('DELETE calendar','DELETE ledger','DELETE market/alerts') then
    delete from public.items where owner=account.id and id=item_id and kind=
      case op when 'DELETE calendar' then 'task' when 'DELETE ledger' then 'ledger' else 'pricealert' end;
    return '{"done":true}';
  elsif op in ('PUT calendar/open','PUT calendar/done') then
    update public.items set state=split_part(op,'/',2) where owner=account.id and id=item_id and kind='task'
      returning * into rec;
    if not found then raise exception using errcode='VA404'; end if;
  elsif op in ('POST calendar','POST ledger','POST market/alerts') then
    category := case op when 'POST calendar' then 'task' when 'POST ledger' then 'ledger' else 'pricealert' end;
    limit_count := case category when 'task' then 300 when 'ledger' then 5000 else 20 end;
    if (select count(*) from public.items where owner=account.id and kind=category)>=limit_count then
      raise exception using errcode='VA409';
    end if;
    if category='task' then body:=body || '{"plan":false}'::jsonb; end if;
    insert into public.items(owner,kind,state,data,at) values(account.id,category,
      case category when 'task' then 'open' when 'pricealert' then 'on' end,body,ts) returning * into rec;
  else
    raise exception using errcode='VA404';
  end if;
  return rec.data::jsonb || jsonb_build_object('id',rec.id,'at',rec.at,'state',rec.state);
end $$;
revoke all on function vignan.farmer_api(text,text,jsonb,bigint) from public, anon, authenticated;
