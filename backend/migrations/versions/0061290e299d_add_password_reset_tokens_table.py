"""add password reset tokens table

Revision ID: 0061290e299d
Revises: e1eb17b2fa53
Create Date: 2026-01-14 08:18:00.182489
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision = '0061290e299d'
down_revision = 'e1eb17b2fa53'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'password_reset_tokens',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column(
            'user_id',
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey('users.id', ondelete='CASCADE'),
            nullable=False
        ),
        sa.Column('token_hash', sa.String(length=64), nullable=False),
        sa.Column('expires_at', sa.DateTime(), nullable=False),
        sa.Column('used', sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column('created_at', sa.DateTime(), nullable=True),
    )

    op.create_index(
        'ix_password_reset_tokens_token_hash',
        'password_reset_tokens',
        ['token_hash'],
        unique=False
    )


def downgrade():
    op.drop_index(
        'ix_password_reset_tokens_token_hash',
        table_name='password_reset_tokens'
    )
    op.drop_table('password_reset_tokens')
