import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { accountsService } from '../api/accountsService';
import { catalogService } from '../api/catalogService';
import { transactionsService } from '../api/transactionsService';
import { useApi } from '../api/useApi';
import ErrorMessage, { SuccessMessage } from '../components/ErrorMessage';
import Modal from '../components/Modal';
import Spinner from '../components/Spinner';
import TagChip from '../components/TagChip';
import { formatDate, formatMoney, todayIso } from '../components/format';

const TYPES = ['EXPENSE', 'INCOME', 'TRANSFER'];
const SORT_FIELDS = [
  { value: 'date', label: 'Date' },
  { value: 'amount', label: 'Amount' },
  { value: 'type', label: 'Type' },
  { value: 'description', label: 'Description' },
];
const PAGE_SIZES = [10, 20, 50];

/**
 * Main protected feature: full CRUD for the user's transactions.
 * Filtering, search, sorting, and pagination are synced with URL query parameters
 * and executed on the backend API.
 */
export default function TransactionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const typeFilter = searchParams.get('type') || '';
  const tagFilter = searchParams.get('tagId') ? Number(searchParams.get('tagId')) : null;
  const searchFilter = searchParams.get('search') || '';
  const startDate = searchParams.get('startDate') || '';
  const endDate = searchParams.get('endDate') || '';
  const sortBy = searchParams.get('sortBy') || 'date';
  const sortDir = searchParams.get('sortDir') || 'desc';
  const page = Math.max(0, Number(searchParams.get('page') || 0));
  const size = PAGE_SIZES.includes(Number(searchParams.get('size'))) ? Number(searchParams.get('size')) : 10;

  const [searchDraft, setSearchDraft] = useState(searchFilter);
  const [editing, setEditing] = useState(null); // null | 'new' | transaction
  const [notice, setNotice] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const updateParams = (updates, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') {
        next.delete(key);
      } else {
        next.set(key, String(value));
      }
    });
    if (resetPage && updates.page === undefined) {
      next.delete('page');
    }
    setSearchParams(next, { replace: true });
  };

  const { data, loading, error, reload } = useApi(async (signal) => {
    const [txPage, accounts, categories, tags] = await Promise.all([
      transactionsService.list(
        {
          type: typeFilter || undefined,
          tagId: tagFilter || undefined,
          search: searchFilter || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          sortBy,
          sortDir,
          page,
          size,
        },
        { signal }
      ),
      accountsService.list({ signal }),
      catalogService.listCategories({ signal }),
      catalogService.listTags({ signal }),
    ]);
    return { txPage, accounts, categories, tags };
  }, [typeFilter, tagFilter, searchFilter, startDate, endDate, sortBy, sortDir, page, size]);

  if (loading && !data) return <Spinner label="Loading transactions…" />;
  if (error && !data) return <ErrorMessage error={error} onRetry={reload} />;

  const { txPage, accounts, categories, tags } = data;
  const transactions = txPage.content;
  const accountById = (id) => accounts.find((a) => a.id === id);
  const categoryById = (id) => categories.find((c) => c.id === id);

  const hasActiveFilters = Boolean(typeFilter || tagFilter || searchFilter || startDate || endDate);

  const clearFilters = () => {
    setSearchDraft('');
    setSearchParams({}, { replace: true });
  };

  const submitSearch = (e) => {
    e.preventDefault();
    updateParams({ search: searchDraft.trim() });
  };

  const onSaved = async (message) => {
    setEditing(null);
    setNotice(message);
    setActionError(null);
    await reload();
  };

  const remove = async (t) => {
    if (!window.confirm(`Delete "${t.description || t.type}"? The account balance will be adjusted back.`)) return;
    setDeletingId(t.id);
    setActionError(null);
    setNotice(null);
    try {
      await transactionsService.remove(t.id);
      setNotice('Transaction deleted and balances restored.');
      await reload();
    } catch (err) {
      setActionError(err);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Transactions</h1>
          <p className="muted">Income, expenses and transfers between your accounts. Balances update automatically.</p>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => setEditing('new')} disabled={accounts.length === 0}>
          + New transaction
        </button>
      </div>

      {accounts.length === 0 && (
        <div className="alert alert--info">You need an account first. <Link to="/accounts">Create one →</Link></div>
      )}
      <SuccessMessage>{notice}</SuccessMessage>
      <ErrorMessage error={actionError} />
      <ErrorMessage error={error} onRetry={reload} />

      <div className="toolbar card">
        <div className="toolbar__controls">
          <div className="segmented" role="group" aria-label="Filter by type">
            {['', ...TYPES].map((t) => (
              <button
                key={t || 'all'}
                type="button"
                className={typeFilter === t ? 'active' : ''}
                onClick={() => updateParams({ type: t })}
              >
                {t ? t.charAt(0) + t.slice(1).toLowerCase() : 'All'}
              </button>
            ))}
          </div>

          <form className="inline-form toolbar__search" onSubmit={submitSearch}>
            <input
              type="search"
              placeholder="Search description…"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              aria-label="Search transactions"
            />
            <button type="submit" className="btn btn--ghost btn--sm">Search</button>
          </form>

          <input
            type="date"
            value={startDate}
            onChange={(e) => updateParams({ startDate: e.target.value })}
            aria-label="Start date"
            title="From date"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => updateParams({ endDate: e.target.value })}
            aria-label="End date"
            title="To date"
          />

          <select
            value={sortBy}
            onChange={(e) => updateParams({ sortBy: e.target.value })}
            aria-label="Sort by"
          >
            {SORT_FIELDS.map((f) => (
              <option key={f.value} value={f.value}>Sort: {f.label}</option>
            ))}
          </select>

          <select
            value={sortDir}
            onChange={(e) => updateParams({ sortDir: e.target.value })}
            aria-label="Sort direction"
          >
            <option value="desc">Newest / High</option>
            <option value="asc">Oldest / Low</option>
          </select>

          {hasActiveFilters && (
            <button type="button" className="btn btn--ghost btn--sm" onClick={clearFilters}>
              Clear
            </button>
          )}
        </div>

        <div className="tag-list">
          {tags.map((tag) => (
            <TagChip
              key={tag.id}
              tag={tag}
              selected={tagFilter === tag.id}
              onClick={() => updateParams({ tagId: tagFilter === tag.id ? '' : tag.id })}
            />
          ))}
        </div>
        {loading && <Spinner small label="Refreshing" />}
      </div>

      {transactions.length === 0 ? (
        <div className="empty card"><p>No transactions match.</p></div>
      ) : (
        <>
          <div className="card table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Account</th>
                  <th>Category</th>
                  <th>Tags</th>
                  <th className="right">Amount</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {transactions.map((t) => {
                  const account = accountById(t.accountId);
                  const target = t.targetAccountId ? accountById(t.targetAccountId) : null;
                  return (
                    <tr key={t.id}>
                      <td className="nowrap">{formatDate(t.date)}</td>
                      <td>{t.description || <span className="muted">—</span>}</td>
                      <td>
                        {account?.name ?? `#${t.accountId}`}
                        {target && <span className="muted"> → {target.name}</span>}
                      </td>
                      <td>{t.categoryId ? categoryById(t.categoryId)?.name : <span className="badge badge--transfer">TRANSFER</span>}</td>
                      <td><div className="tag-list">{t.tags.map((tag) => <TagChip key={tag.id} tag={tag} />)}</div></td>
                      <td className={`right nowrap amount amount--${t.type.toLowerCase()}`}>
                        {t.type === 'EXPENSE' ? '−' : t.type === 'INCOME' ? '+' : ''}
                        {formatMoney(t.amount, account?.currency || 'KZT')}
                      </td>
                      <td className="nowrap right">
                        <button type="button" className="btn btn--ghost btn--sm" onClick={() => setEditing(t)}>Edit</button>
                        <button type="button" className="btn btn--danger btn--sm" onClick={() => remove(t)} disabled={deletingId === t.id}>
                          {deletingId === t.id ? '…' : 'Delete'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="card pagination">
            <span className="muted">
              Page {txPage.page + 1} of {Math.max(1, txPage.totalPages)} ({txPage.totalElements} total)
            </span>
            <div className="pagination__controls">
              <select
                value={size}
                onChange={(e) => updateParams({ size: e.target.value })}
                aria-label="Rows per page"
              >
                {PAGE_SIZES.map((s) => (
                  <option key={s} value={s}>{s} / page</option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                disabled={txPage.first}
                onClick={() => updateParams({ page: txPage.page - 1 }, false)}
              >
                ← Prev
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                disabled={txPage.last || txPage.totalPages === 0}
                onClick={() => updateParams({ page: txPage.page + 1 }, false)}
              >
                Next →
              </button>
            </div>
          </div>
        </>
      )}

      {editing && (
        <TransactionForm
          initial={editing === 'new' ? null : editing}
          accounts={accounts}
          categories={categories}
          tags={tags}
          onCancel={() => setEditing(null)}
          onSaved={onSaved}
        />
      )}
    </>
  );
}

function TransactionForm({ initial, accounts, categories, tags, onCancel, onSaved }) {
  const [form, setForm] = useState(() => ({
    type: initial?.type ?? 'EXPENSE',
    accountId: initial?.accountId ?? accounts[0]?.id ?? '',
    targetAccountId: initial?.targetAccountId ?? '',
    categoryId: initial?.categoryId ?? '',
    amount: initial?.amount ?? '',
    date: initial?.date ?? todayIso(),
    description: initial?.description ?? '',
    tagIds: initial?.tags?.map((t) => t.id) ?? [],
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });
  const matchingCategories = categories.filter((c) => c.type === form.type);
  const isTransfer = form.type === 'TRANSFER';

  const changeType = (type) => {
    setForm({ ...form, type, categoryId: '', targetAccountId: type === 'TRANSFER' ? form.targetAccountId : '' });
  };

  const toggleTag = (id) => setForm({
    ...form,
    tagIds: form.tagIds.includes(id) ? form.tagIds.filter((x) => x !== id) : [...form.tagIds, id],
  });

  const onSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const body = {
      type: form.type,
      accountId: Number(form.accountId),
      targetAccountId: isTransfer && form.targetAccountId ? Number(form.targetAccountId) : null,
      categoryId: !isTransfer && form.categoryId ? Number(form.categoryId) : null,
      amount: Number(form.amount),
      date: form.date,
      description: form.description.trim() || null,
      tagIds: form.tagIds,
    };
    try {
      if (initial) {
        await transactionsService.update(initial.id, body);
        await onSaved('Transaction updated.');
      } else {
        await transactionsService.create(body);
        await onSaved('Transaction added.');
      }
    } catch (err) {
      setError(err);
      setSaving(false);
    }
  };

  return (
    <Modal title={initial ? 'Edit transaction' : 'New transaction'} onClose={onCancel}>
      <ErrorMessage error={error} />
      <form className="form" onSubmit={onSubmit}>
        <div className="segmented segmented--full" role="group" aria-label="Type">
          {TYPES.map((t) => (
            <button key={t} type="button" className={form.type === t ? 'active' : ''} onClick={() => changeType(t)}>
              {t.charAt(0) + t.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
        <div className="form__row">
          <label>
            {isTransfer ? 'From account' : 'Account'}
            <select value={form.accountId} onChange={set('accountId')} required>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({formatMoney(a.balance, a.currency)})</option>)}
            </select>
          </label>
          {isTransfer ? (
            <label>
              To account
              <select value={form.targetAccountId} onChange={set('targetAccountId')} required>
                <option value="">Choose…</option>
                {accounts.filter((a) => String(a.id) !== String(form.accountId)).map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </label>
          ) : (
            <label>
              Category
              <select value={form.categoryId} onChange={set('categoryId')}>
                <option value="">No category</option>
                {matchingCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
          )}
        </div>
        <div className="form__row">
          <label>
            Amount
            <input type="number" min="0.01" step="0.01" value={form.amount} onChange={set('amount')} required />
          </label>
          <label>
            Date
            <input type="date" value={form.date} onChange={set('date')} required />
          </label>
        </div>
        <label>
          Description
          <input value={form.description} onChange={set('description')} maxLength={255} placeholder="e.g. Groceries at Magnum" />
        </label>
        <div>
          <span className="label">Tags</span>
          <div className="tag-list">
            {tags.map((tag) => (
              <TagChip key={tag.id} tag={tag} selected={form.tagIds.includes(tag.id)} onClick={() => toggleTag(tag.id)} />
            ))}
          </div>
        </div>
        <div className="form__actions">
          <button type="button" className="btn btn--ghost" onClick={onCancel}>Cancel</button>
          <button className="btn btn--primary" disabled={saving}>
            {saving ? <><Spinner small /> Saving…</> : initial ? 'Save changes' : 'Add transaction'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
