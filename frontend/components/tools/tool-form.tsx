"use client"

import { useEffect, useId, useRef, useState, type FormEvent } from "react"
import { PlusIcon, Trash2Icon, XIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  ApiError,
  apiCategories,
  apiCreateCategory,
  apiCreateTag,
  apiCreateTool,
  apiDeleteToolImage,
  apiRoles,
  apiTags,
  apiTool,
  apiUpdateTool,
  apiUploadToolImage,
  type NamedTerm,
  type Tool,
  type ToolImage,
  type ToolPayload,
} from "@/lib/api"
import { SELECT_CLASS_NAME } from "@/lib/constants"
import { formatRole } from "@/lib/roles"

const LINK_TYPES = ["example", "video", "docs", "other"]
const DIFFICULTIES = ["beginner", "intermediate", "advanced"]
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"]
const MAX_IMAGE_SIZE = 2 * 1024 * 1024
const MAX_IMAGES = 5
const MAX_NAME_LENGTH = 255
const MAX_URL_LENGTH = 2048
const MAX_TEXT_LENGTH = 2500
const MAX_LINK_LABEL_LENGTH = 255

const GROUP_LABEL =
  "font-console text-xs uppercase tracking-wider text-muted-foreground"

const HINT_TEXT = "font-console text-[10px] text-muted-foreground"

interface LinkDraft {
  type: string
  url: string
  label: string
}

interface NewImage {
  file: File
  preview: string
}

interface ToolFormProps {
  tool?: Tool
  onSaved: (tool: Tool) => void
  onCancel?: () => void
}

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback
}

function fieldError(
  fields: Record<string, string[]>,
  key: string
): string | undefined {
  if (fields[key]?.[0]) return fields[key][0]
  for (const [field, messages] of Object.entries(fields)) {
    if (field.startsWith(`${key}.`) || field.startsWith(`${key}[`)) {
      return messages[0]
    }
  }
  return undefined
}

function urlErrorMessage(value: string, field: string): string | undefined {
  const trimmed = value.trim()
  if (trimmed === "") return undefined
  if (trimmed.length > MAX_URL_LENGTH) {
    return `The ${field} may not be greater than ${MAX_URL_LENGTH} characters.`
  }
  if (/[\x00-\x20\x7f]/.test(trimmed)) {
    return `The ${field} must not contain spaces or control characters.`
  }
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return `The ${field} must be a valid http or https URL.`
  }
  if (
    (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
    parsed.hostname === ""
  ) {
    return `The ${field} must be a valid http or https URL.`
  }
  return undefined
}

interface TermMultiSelectProps {
  label: string
  options: NamedTerm[]
  selectedIds: number[]
  onToggle: (id: number) => void
  formatOption?: (option: NamedTerm) => string
  error?: string
  onCreate?: (name: string) => Promise<boolean>
}

function TermMultiSelect({
  label,
  options,
  selectedIds,
  onToggle,
  formatOption,
  error,
  onCreate,
}: TermMultiSelectProps) {
  const [newName, setNewName] = useState("")
  const [creating, setCreating] = useState(false)
  const labelId = useId()

  async function handleCreate() {
    const name = newName.trim()
    if (!name || !onCreate || creating) return
    setCreating(true)
    try {
      const created = await onCreate(name)
      if (created) setNewName("")
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="grid gap-1.5">
      <Label id={labelId}>{label}</Label>
      <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby={labelId}>
        {options.map((option) => {
          const active = selectedIds.includes(option.id)
          return (
            <Button
              key={option.id}
              type="button"
              size="xs"
              variant={active ? "default" : "outline"}
              aria-pressed={active}
              onClick={() => onToggle(option.id)}
            >
              {formatOption ? formatOption(option) : option.name}
            </Button>
          )
        })}
      </div>
      {onCreate && (
        <div className="flex gap-1.5">
          <Input
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault()
                void handleCreate()
              }
            }}
            placeholder={`New ${label.toLowerCase()}...`}
            aria-label={`New ${label.toLowerCase()}`}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleCreate()}
            disabled={creating || newName.trim() === ""}
          >
            <PlusIcon aria-hidden />
            Add
          </Button>
        </div>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  )
}

export function ToolForm({ tool, onSaved, onCancel }: ToolFormProps) {
  const isEdit = tool !== undefined
  const linksLabelId = useId()

  const [name, setName] = useState(tool?.name ?? "")
  const [url, setUrl] = useState(tool?.url ?? "")
  const [docsUrl, setDocsUrl] = useState(tool?.docs_url ?? "")
  const [description, setDescription] = useState(tool?.description ?? "")
  const [usage, setUsage] = useState(tool?.usage ?? "")
  const [examples, setExamples] = useState(tool?.examples ?? "")
  const [difficulty, setDifficulty] = useState(tool?.difficulty ?? "")
  const [docsMarkdown, setDocsMarkdown] = useState(tool?.docs_markdown ?? "")

  const [roles, setRoles] = useState<NamedTerm[]>([])
  const [categories, setCategories] = useState<NamedTerm[]>([])
  const [tags, setTags] = useState<NamedTerm[]>([])
  const [roleIds, setRoleIds] = useState<number[]>(
    tool?.roles.map((role) => role.id) ?? []
  )
  const [categoryIds, setCategoryIds] = useState<number[]>(
    tool?.categories.map((category) => category.id) ?? []
  )
  const [tagIds, setTagIds] = useState<number[]>(
    tool?.tags.map((tag) => tag.id) ?? []
  )

  const [links, setLinks] = useState<LinkDraft[]>(
    tool?.links.map((link) => ({
      type: link.type,
      url: link.url,
      label: link.label ?? "",
    })) ?? []
  )

  const [existingImages, setExistingImages] = useState<ToolImage[]>(
    tool?.images ?? []
  )
  const [removedImageIds, setRemovedImageIds] = useState<number[]>([])
  const [newImages, setNewImages] = useState<NewImage[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({})

  useEffect(() => {
    let active = true
    Promise.all([apiRoles(), apiCategories(), apiTags()])
      .then(([roleOptions, categoryOptions, tagOptions]) => {
        if (!active) return
        setRoles(roleOptions)
        setCategories(categoryOptions)
        setTags(tagOptions)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [])

  const newImagesRef = useRef<NewImage[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    newImagesRef.current = newImages
  }, [newImages])

  useEffect(() => {
    return () => {
      for (const image of newImagesRef.current) {
        URL.revokeObjectURL(image.preview)
      }
    }
  }, [])

  function toggle(id: number, selected: number[]): number[] {
    return selected.includes(id)
      ? selected.filter((value) => value !== id)
      : [...selected, id]
  }

  async function createCategory(name: string): Promise<boolean> {
    try {
      const category = await apiCreateCategory(name)
      setCategories((prev) =>
        [...prev, category].sort((a, b) => a.name.localeCompare(b.name))
      )
      setCategoryIds((prev) => [...prev, category.id])
      toast.success(`Category "${category.name}" created.`)
      return true
    } catch (err) {
      toast.error(errorMessage(err, "Could not create the category."))
      return false
    }
  }

  async function createTag(name: string): Promise<boolean> {
    try {
      const tag = await apiCreateTag(name)
      setTags((prev) =>
        [...prev, tag].sort((a, b) => a.name.localeCompare(b.name))
      )
      setTagIds((prev) => [...prev, tag.id])
      toast.success(`Tag "${tag.name}" created.`)
      return true
    } catch (err) {
      toast.error(errorMessage(err, "Could not create the tag."))
      return false
    }
  }

  function addLink() {
    setLinks((prev) => [...prev, { type: "example", url: "", label: "" }])
  }

  function updateLink(index: number, patch: Partial<LinkDraft>) {
    setLinks((prev) =>
      prev.map((link, i) => (i === index ? { ...link, ...patch } : link))
    )
  }

  function removeLink(index: number) {
    setLinks((prev) => prev.filter((_, i) => i !== index))
  }

  function markImageForRemoval(image: ToolImage) {
    setExistingImages((prev) => prev.filter((item) => item.id !== image.id))
    setRemovedImageIds((prev) => [...prev, image.id])
  }

  function handleFiles(files: FileList | null) {
    if (!files) return
    const accepted: NewImage[] = []
    for (const file of Array.from(files)) {
      if (!IMAGE_TYPES.includes(file.type)) {
        toast.error(`${file.name}: only JPG, PNG and WebP images are allowed.`)
        continue
      }
      if (file.size > MAX_IMAGE_SIZE) {
        toast.error(`${file.name}: the image must be at most 2 MB.`)
        continue
      }
      accepted.push({ file, preview: URL.createObjectURL(file) })
    }
    setNewImages((prev) => {
      if (existingImages.length + prev.length + accepted.length > MAX_IMAGES) {
        toast.error(`A tool may have at most ${MAX_IMAGES} images.`)
        return prev
      }
      return [...prev, ...accepted]
    })
  }

  function removeNewImage(index: number) {
    setNewImages((prev) => {
      URL.revokeObjectURL(prev[index].preview)
      return prev.filter((_, i) => i !== index)
    })
  }

  function buildPayload(): ToolPayload {
    return {
      name: name.trim(),
      url: url.trim(),
      docs_url: docsUrl.trim() || null,
      docs_markdown: docsMarkdown || null,
      description: description.trim(),
      usage: usage.trim(),
      examples: examples.trim() || null,
      difficulty: difficulty || null,
      categories: categoryIds,
      roles: roleIds,
      tags: tagIds,
      links: links
        .filter((link) => link.url.trim() !== "")
        .map((link) => ({
          type: link.type,
          url: link.url.trim(),
          label: link.label.trim() || null,
        })),
    }
  }

  function collectFieldErrors(): Record<string, string[]> {
    const errors: Record<string, string[]> = {}
    const setError = (field: string, message: string): void => {
      if (!errors[field]) errors[field] = [message]
    }

    const trimmedName = name.trim()
    if (trimmedName === "") {
      setError("name", "The name field is required.")
    } else if (trimmedName.length > MAX_NAME_LENGTH) {
      setError(
        "name",
        `The name may not be greater than ${MAX_NAME_LENGTH} characters.`
      )
    }

    const trimmedUrl = url.trim()
    if (trimmedUrl === "") {
      setError("url", "The url field is required.")
    } else {
      const message = urlErrorMessage(trimmedUrl, "url")
      if (message) setError("url", message)
    }

    const docsUrlMessage = urlErrorMessage(docsUrl, "documentation URL")
    if (docsUrlMessage) setError("docs_url", docsUrlMessage)

    const trimmedDescription = description.trim()
    if (trimmedDescription === "") {
      setError("description", "The description field is required.")
    } else if (trimmedDescription.length > MAX_TEXT_LENGTH) {
      setError(
        "description",
        `The description may not be greater than ${MAX_TEXT_LENGTH} characters.`
      )
    }

    if (usage.trim() === "") {
      setError("usage", "The usage field is required.")
    }

    if (examples.trim().length > MAX_TEXT_LENGTH) {
      setError(
        "examples",
        `The examples may not be greater than ${MAX_TEXT_LENGTH} characters.`
      )
    }

    if (categoryIds.length === 0) {
      setError("categories", "The categories field is required.")
    }

    if (roleIds.length === 0) {
      setError("roles", "The roles field is required.")
    }

    links.forEach((link, index) => {
      if (link.url.trim() === "") return
      const message = urlErrorMessage(link.url, `link ${index + 1} URL`)
      if (message) setError(`links.${index}.url`, message)
      if (link.label.trim().length > MAX_LINK_LABEL_LENGTH) {
        setError(
          `links.${index}.label`,
          `The link label may not be greater than ${MAX_LINK_LABEL_LENGTH} characters.`
        )
      }
    })

    return errors
  }

  async function uploadNewImages(toolId: number): Promise<string | null> {
    for (const image of newImages) {
      try {
        await apiUploadToolImage(toolId, image.file)
      } catch (err) {
        return errorMessage(err, "An image could not be uploaded.")
      }
    }
    return null
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const validationErrors = collectFieldErrors()
    setFieldErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) {
      return
    }
    setSubmitting(true)
    try {
      const payload = buildPayload()
      let saved: Tool
      let imageWarning: string | null = null

      if (isEdit && tool) {
        saved = await apiUpdateTool(tool.id, payload)
        for (const imageId of removedImageIds) {
          await apiDeleteToolImage(tool.id, imageId)
        }
        imageWarning = await uploadNewImages(tool.id)
        saved = await apiTool(tool.id)
        toast.success("Tool updated.")
      } else {
        saved = await apiCreateTool(payload)
        imageWarning = await uploadNewImages(saved.id)
        saved = await apiTool(saved.id)
        toast.success("Tool created.")
      }

      if (imageWarning) {
        toast.error(imageWarning)
      }
      onSaved(saved)
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 422) setFieldErrors(err.fields)
        toast.error(err.message)
      } else {
        toast.error("Something went wrong. Please try again.")
      }
    } finally {
      setSubmitting(false)
    }
  }

  const remainingImageSlots =
    MAX_IMAGES - existingImages.length - newImages.length

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      className="clip-chamfer hud-corner relative grid gap-5 border bg-card/60 p-4 backdrop-blur sm:p-6"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px overflow-hidden"
      >
        <div className="sweep h-px w-2/5 bg-gradient-to-r from-transparent via-accent-cyan to-transparent" />
      </div>

      <div className="grid gap-1.5">
        <p className="font-console text-[10px] uppercase tracking-[0.3em] text-accent-cyan">
          {isEdit ? "// Modify unit" : "// New unit registration"}
        </p>
        <div aria-hidden className="divider-angle" />
      </div>

      <section className="grid gap-3">
        <h2 className={GROUP_LABEL}>Identification</h2>

        <div className="grid gap-1.5">
          <Label htmlFor="tool-name">Name</Label>
          <Input
            id="tool-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={fieldError(fieldErrors, "name") !== undefined}
          />
          {fieldError(fieldErrors, "name") && (
            <p className="text-sm text-destructive">
              {fieldError(fieldErrors, "name")}
            </p>
          )}
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="tool-url">URL</Label>
          <Input
            id="tool-url"
            type="text"
            inputMode="url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://..."
            aria-invalid={fieldError(fieldErrors, "url") !== undefined}
          />
          {fieldError(fieldErrors, "url") && (
            <p className="text-sm text-destructive">
              {fieldError(fieldErrors, "url")}
            </p>
          )}
        </div>
      </section>

      <div aria-hidden className="divider-angle" />

      <section className="grid gap-3">
        <h2 className={GROUP_LABEL}>Operational brief</h2>

        <div className="grid gap-1.5">
          <Label htmlFor="tool-description">Description</Label>
          <Textarea
            id="tool-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            aria-invalid={fieldError(fieldErrors, "description") !== undefined}
          />
          {fieldError(fieldErrors, "description") && (
            <p className="text-sm text-destructive">
              {fieldError(fieldErrors, "description")}
            </p>
          )}
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="tool-usage">Usage</Label>
          <Textarea
            id="tool-usage"
            value={usage}
            onChange={(event) => setUsage(event.target.value)}
            aria-invalid={fieldError(fieldErrors, "usage") !== undefined}
          />
          {fieldError(fieldErrors, "usage") && (
            <p className="text-sm text-destructive">
              {fieldError(fieldErrors, "usage")}
            </p>
          )}
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="tool-examples">Examples</Label>
          <Textarea
            id="tool-examples"
            value={examples}
            onChange={(event) => setExamples(event.target.value)}
            placeholder="Optional"
            aria-invalid={fieldError(fieldErrors, "examples") !== undefined}
          />
          {fieldError(fieldErrors, "examples") && (
            <p className="text-sm text-destructive">
              {fieldError(fieldErrors, "examples")}
            </p>
          )}
        </div>
      </section>

      <div aria-hidden className="divider-angle" />

      <section className="grid gap-3">
        <h2 className={GROUP_LABEL}>Classification</h2>

        <div className="grid gap-1.5">
          <Label htmlFor="tool-difficulty">Difficulty</Label>
          <select
            id="tool-difficulty"
            value={difficulty}
            onChange={(event) => setDifficulty(event.target.value)}
            className={SELECT_CLASS_NAME}
          >
            <option value="">Not set</option>
            {DIFFICULTIES.map((level) => (
              <option key={level} value={level}>
                {level.charAt(0).toUpperCase() + level.slice(1)}
              </option>
            ))}
          </select>
          {fieldError(fieldErrors, "difficulty") && (
            <p className="text-sm text-destructive">
              {fieldError(fieldErrors, "difficulty")}
            </p>
          )}
        </div>

        <TermMultiSelect
          label="Categories"
          options={categories}
          selectedIds={categoryIds}
          onToggle={(id) => setCategoryIds((prev) => toggle(id, prev))}
          error={fieldError(fieldErrors, "categories")}
          onCreate={createCategory}
        />

        <TermMultiSelect
          label="Roles"
          options={roles}
          selectedIds={roleIds}
          onToggle={(id) => setRoleIds((prev) => toggle(id, prev))}
          formatOption={(role) => formatRole(role.name)}
          error={fieldError(fieldErrors, "roles")}
        />

        <TermMultiSelect
          label="Tags"
          options={tags}
          selectedIds={tagIds}
          onToggle={(id) => setTagIds((prev) => toggle(id, prev))}
          error={fieldError(fieldErrors, "tags")}
          onCreate={createTag}
        />
      </section>

      <div aria-hidden className="divider-angle" />

      <section className="grid gap-3">
        <h2 className={GROUP_LABEL}>Documentation</h2>

        <div className="grid gap-1.5">
          <Label htmlFor="tool-docs-url">Documentation URL</Label>
          <Input
            id="tool-docs-url"
            type="text"
            inputMode="url"
            value={docsUrl}
            onChange={(event) => setDocsUrl(event.target.value)}
            placeholder="https://... (optional)"
            aria-invalid={fieldError(fieldErrors, "docs_url") !== undefined}
          />
          {fieldError(fieldErrors, "docs_url") && (
            <p className="text-sm text-destructive">
              {fieldError(fieldErrors, "docs_url")}
            </p>
          )}
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="tool-docs-markdown">Documentation (markdown)</Label>
          <Textarea
            id="tool-docs-markdown"
            value={docsMarkdown}
            onChange={(event) => setDocsMarkdown(event.target.value)}
            placeholder="Optional"
            aria-invalid={
              fieldError(fieldErrors, "docs_markdown") !== undefined
            }
          />
          {fieldError(fieldErrors, "docs_markdown") && (
            <p className="text-sm text-destructive">
              {fieldError(fieldErrors, "docs_markdown")}
            </p>
          )}
        </div>
      </section>

      <div aria-hidden className="divider-angle" />

      <section className="grid gap-3">
        <h2 className={GROUP_LABEL}>Uplinks</h2>

        <div className="grid gap-1.5">
          <Label id={linksLabelId}>Links</Label>
          <div role="group" aria-labelledby={linksLabelId} className="grid gap-1.5">
          {links.map((link, index) => (
            <div key={index} className="flex flex-wrap items-center gap-1.5">
              <select
                value={link.type}
                onChange={(event) =>
                  updateLink(index, { type: event.target.value })
                }
                className={`${SELECT_CLASS_NAME} w-28`}
                aria-label="Link type"
              >
                {LINK_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
              <Input
                value={link.url}
                onChange={(event) => updateLink(index, { url: event.target.value })}
                placeholder="https://..."
                className="min-w-40 flex-1"
                inputMode="url"
                aria-label="Link URL"
              />
              <Input
                value={link.label}
                onChange={(event) =>
                  updateLink(index, { label: event.target.value })
                }
                placeholder="Label (optional)"
                className="w-40"
                aria-label="Link label"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => removeLink(index)}
                aria-label="Remove link"
              >
                <Trash2Icon aria-hidden />
              </Button>
            </div>
          ))}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-fit"
            onClick={addLink}
          >
            <PlusIcon aria-hidden />
            Add link
          </Button>
          {fieldError(fieldErrors, "links") && (
            <p className="text-sm text-destructive">
              {fieldError(fieldErrors, "links")}
            </p>
          )}
        </div>
      </section>

      <div aria-hidden className="divider-angle" />

      <section className="grid gap-3">
        <h2 className={GROUP_LABEL}>Visual feed</h2>

        <div className="grid gap-1.5">
          <Label htmlFor="tool-images">Screenshots</Label>
          <p className={HINT_TEXT}>
            JPG, PNG or WebP, max 2 MB each, up to {MAX_IMAGES} images.
          </p>
          <p className={HINT_TEXT}>
            {'// '}
            {remainingImageSlots}/{MAX_IMAGES} slots free
          </p>
          {existingImages.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-3">
              {existingImages.map((image) => (
                <div key={image.id} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={image.url}
                    alt={image.original_name}
                    className="clip-chamfer-sm h-24 w-full border object-cover"
                  />
                  <Button
                    type="button"
                    variant="destructive"
                    size="icon-xs"
                    className="absolute top-1 right-1"
                    onClick={() => markImageForRemoval(image)}
                    aria-label={`Remove ${image.original_name}`}
                  >
                    <XIcon aria-hidden />
                  </Button>
                </div>
              ))}
            </div>
          )}
          {newImages.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-3">
              {newImages.map((image, index) => (
                <div key={image.preview} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={image.preview}
                    alt={image.file.name}
                    className="clip-chamfer-sm h-24 w-full border object-cover"
                  />
                  <Button
                    type="button"
                    variant="destructive"
                    size="icon-xs"
                    className="absolute top-1 right-1"
                    onClick={() => removeNewImage(index)}
                    aria-label={`Remove ${image.file.name}`}
                  >
                    <XIcon aria-hidden />
                  </Button>
                </div>
              ))}
            </div>
          )}
          <input
            ref={fileInputRef}
            id="tool-images"
            type="file"
            className="sr-only"
            accept={IMAGE_TYPES.join(",")}
            multiple
            disabled={remainingImageSlots <= 0}
            onChange={(event) => {
              handleFiles(event.target.files)
              event.target.value = ""
            }}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-fit"
            disabled={remainingImageSlots <= 0}
            onClick={() => fileInputRef.current?.click()}
          >
            <PlusIcon aria-hidden />
            Add images
          </Button>
          {fieldError(fieldErrors, "image") && (
            <p className="text-sm text-destructive">
              {fieldError(fieldErrors, "image")}
            </p>
          )}
        </div>
      </section>

      <div aria-hidden className="divider-angle" />

      <div className="flex items-center gap-2">
        <Button type="submit" disabled={submitting}>
          {submitting
            ? "Saving..."
            : isEdit
              ? "Save changes"
              : "Create tool"}
        </Button>
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={submitting}
          >
            Cancel
          </Button>
        )}
      </div>
    </form>
  )
}