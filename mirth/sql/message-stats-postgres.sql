-- Mirth Connect / OIE message statistics, PostgreSQL message database (Mirth 3.x, 4.x and OIE schema)
-- Read-only queries. Run them on a replica or off-hours on busy servers.
--
-- Each channel has its own tables, named by its local channel id: d_m<N> (messages),
-- d_mm<N> (one row per connector: source = metadata_id 0, destinations 1, 2, ...), d_mc<N> (content).
-- Replace 1 below with the channel's local id from query 0.
--
-- Connector status: R received, F filtered, T transformed, S sent, Q queued, E error, P pending.
-- Author: Giovanni Giannola. MIT License.

-- 0. Which local id belongs to which channel
select lc.local_channel_id, ch.name, lc.channel_id
from d_channels lc
join channel ch on ch.id = lc.channel_id
order by ch.name;

-- 1. Messages per hour, last 24 hours, with how many had an error anywhere
select date_trunc('hour', m.received_date)                                    as hour,
       count(*)                                                               as messages,
       count(*) filter (where exists (select 1 from d_mm1 e
                                      where e.message_id = m.id and e.status = 'E')) as with_errors
from d_m1 m
where m.received_date >= now() - interval '24 hours'
group by 1
order by 1;

-- 2. Slowest messages in the last hour: from receipt to the last destination that sent it
select m.id                                                                   as message_id,
       src.received_date,
       max(d.response_date)                                                   as last_sent,
       round(extract(epoch from max(d.response_date) - src.received_date) * 1000) as ms
from d_m1 m
join d_mm1 src on src.message_id = m.id and src.metadata_id = 0
join d_mm1 d   on d.message_id = m.id and d.metadata_id > 0 and d.status = 'S'
where src.received_date >= now() - interval '1 hour'
group by m.id, src.received_date
order by ms desc
limit 20;

-- 3. What is waiting in each destination queue right now
select d.metadata_id, d.connector_name, count(*) as queued, min(d.received_date) as oldest
from d_mm1 d
where d.status = 'Q'
group by d.metadata_id, d.connector_name
order by queued desc;

-- 4. Latest errors with their error text (content_type 12 = processing error)
select d.message_id, d.connector_name, d.received_date, left(c.content, 300) as error
from d_mm1 d
join d_mc1 c on c.message_id = d.message_id and c.metadata_id = d.metadata_id and c.content_type = 12
where d.status = 'E'
order by d.received_date desc
limit 50;
