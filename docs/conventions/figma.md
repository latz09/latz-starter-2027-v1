# Figma (MCP server)

The project ships `.mcp.json` with Figma's remote MCP server (URL only, spec 16 S3).
Sign-in is per machine and lives in the user profile, never in the repo.

## Setup on a new client (runbook A1)

1. Open the client folder in Claude Code. It asks to approve the project's `figma`
   server: **plain Allow**.
2. `/mcp` → figma → **Authenticate** if it says so (browser sign-in to Figma).
3. Check: `whoami` runs without a prompt and lists the plans and seats.

At hand-off (B6) `.mcp.json` may be deleted. It is harmless to leave: it holds no
token, and without a Figma sign-in the server does nothing.

## Permissions (`.claude/settings.json`)

Read tools are allowed, write tools denied (spec 16 B1). Checked against the
server's tool list on Dec 9, 2026 (54 tools). When Figma adds a tool, it is
unlisted, so it prompts until it is sorted here and in the settings.

**Allowed (read, 16):** `whoami`, `create_session`, `get_design_context`,
`get_screenshot`, `get_metadata`, `get_figjam`, `get_variable_defs`,
`get_motion_context`, `get_interaction_context`, `get_comments`, `get_libraries`,
`search_design_system`, `get_code_connect_map`, `get_code_connect_suggestions`,
`get_context_for_code_connect`, `download_assets`.

**Denied (write, 24):**
- change Figma files: `use_figma`, `generate_figma_design`, `send_code_to_figma`,
  `create_new_file`, `create_branch`, `upload_assets`, `generate_diagram`,
  `add_code_connect_map`, `send_code_connect_mappings`
- send data to Figma: `send_feedback`
- AI generation (spends credits): `generate_image`, `generate_vector_illustration`
- change the account library: `create_shader`, `update_shader`,
  `create_generative_plugin`, `update_generative_plugin`, `create_custom_skill`,
  `edit_custom_skill`
- Weave runs, edits, uploads and jobs: `weave_run_model`, `weave_run_tool`,
  `weave_build_workflow`, `weave_cancel_tool_run`, `weave_upload_asset`,
  `weave_request_report`

**Unlisted on purpose (prompts each time, 14):** `export_video`, `get_shader`,
`list_shaders`, `list_file_shaders`, `get_generative_plugin`,
`list_generative_plugins`, `weave_find_model`, `weave_get_model_run_output`,
`weave_get_node_catalog`, `weave_get_tool_inputs`, `weave_get_tool_run_output`,
`weave_get_workflow`, `weave_list_tools`, `weave_search_workspace`. They read
only, but they are not part of the design-to-code build: a prompt for one means
the session has drifted. (`export_video` also starts a render job on Figma's
servers.)

## Assets

`get_design_context` and `download_assets` return temporary asset URLs
(`https://www.figma.com/api/mcp/asset/<id>/<file>.<ext>`, 7 days). Download them
with `npm run figma-asset -- <url> public/<path>` (`scripts.md`), never with curl,
and never use the URL as an image source.
