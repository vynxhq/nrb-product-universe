import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Icon } from './Icons'
import { products } from '../lib/products'
import { normalisePartNumber } from '../lib/decoder'

/** Search that accepts what people type: case, spaces, quotes and dashes do not matter. */
export function SearchBox({ initial, placeholder, autoFocus, label = 'Search', suggestions = true }: { initial?: string; placeholder?: string; autoFocus?: boolean; label?: string; suggestions?: boolean }) {
  const [value, setValue] = useState(initial ?? '')
  const [focused, setFocused] = useState(false)
  const navigate = useNavigate()
  const listId = 'search-suggestions'

  const hits = suggestions && value.trim().length >= 2 ? products.filter((p) => normalisePartNumber(p.partNumber).includes(normalisePartNumber(value))).slice(0, 5) : []

  const submit = (e: FormEvent) => {
    e.preventDefault()
    navigate(`/catalogue/?q=${encodeURIComponent(value.trim())}`)
  }

  return (
    <form className="search-box" role="search" onSubmit={submit}>
      <Icon name="search" size={20} />
      <input
        type="search"
        className="input"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => window.setTimeout(() => setFocused(false), 150)}
        placeholder={placeholder}
        aria-label={label}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        autoFocus={autoFocus}
        // a search box with suggestions is a combobox in ARIA terms
        role="combobox"
        aria-expanded={hits.length > 0 && focused}
        aria-controls={hits.length > 0 ? listId : undefined}
        aria-autocomplete="list"
      />
      <button type="submit" className="btn btn-primary btn-sm" style={{ position: 'absolute', right: 5, top: 5 }}>
        Search
      </button>
      {hits.length > 0 && focused && (
        <ul id={listId} className="suggest" role="listbox" aria-label="Matching part numbers">
          {hits.map((p) => (
            <li key={p.id} role="option" aria-selected={false}>
              <button
                type="button"
                className="suggest-item"
                onMouseDown={(e) => {
                  e.preventDefault()
                  navigate(`/products/${p.id}/`)
                }}
              >
                <span className="pn">{p.partNumber}</span>
                <span className="muted small">{p.family}</span>
              </button>
            </li>
          ))}
          <li>
            <button type="submit" className="suggest-item suggest-all">
              <Icon name="search" size={16} /> See all results for “{value.trim()}”
            </button>
          </li>
        </ul>
      )}
    </form>
  )
}
