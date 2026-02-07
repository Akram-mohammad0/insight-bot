"""initial schema

Revision ID: e1eb17b2fa53
Revises:
Create Date: 2026-01-11 12:12:49.735361
"""

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'e1eb17b2fa53'
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    # ---- insights indexes ----
    with op.batch_alter_table('insights', schema=None) as batch_op:
        batch_op.create_index(
            batch_op.f('ix_insights_meeting_id'),
            ['meeting_id'],
            unique=False
        )

    # ---- meetings indexes ----
    with op.batch_alter_table('meetings', schema=None) as batch_op:
        batch_op.create_index(
            batch_op.f('ix_meetings_moderator_id'),
            ['moderator_id'],
            unique=False
        )

    # ---- transcripts indexes ----
    with op.batch_alter_table('transcripts', schema=None) as batch_op:
        batch_op.create_index(
            batch_op.f('ix_transcripts_meeting_id'),
            ['meeting_id'],
            unique=False
        )

    # ---- users table fixes ----
    with op.batch_alter_table('users', schema=None) as batch_op:
        # ADD name with TEMP DEFAULT so existing rows pass NOT NULL
        batch_op.add_column(
            sa.Column(
                'name',
                sa.String(length=120),
                nullable=False,
                server_default='Unknown'
            )
        )

        batch_op.add_column(
            sa.Column(
                'created_at',
                sa.DateTime(),
                nullable=True
            )
        )

        batch_op.drop_constraint(
            batch_op.f('users_email_key'),
            type_='unique'
        )

        batch_op.create_index(
            batch_op.f('ix_users_email'),
            ['email'],
            unique=True
        )

    # REMOVE the temporary default immediately
    op.alter_column(
        'users',
        'name',
        server_default=None
    )


def downgrade():
    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_users_email'))
        batch_op.create_unique_constraint(
            batch_op.f('users_email_key'),
            ['email'],
            postgresql_nulls_not_distinct=False
        )
        batch_op.drop_column('created_at')
        batch_op.drop_column('name')

    with op.batch_alter_table('transcripts', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_transcripts_meeting_id'))

    with op.batch_alter_table('meetings', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_meetings_moderator_id'))

    with op.batch_alter_table('insights', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_insights_meeting_id'))
